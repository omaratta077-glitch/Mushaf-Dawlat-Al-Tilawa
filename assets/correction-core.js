// تصحيح كلمات التلاوة — منطق مطابقة مستقل قابل للاختبار
(function (root) {
  'use strict';
  function normalizeWord(w) {
    return String(w || '')
      .replace(/[\u064b-\u065f\u0670\u06d6-\u06ed\u0640]/g, '') // تشكيل وتطويل
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
      .replace(/ة/g, 'ه').replace(/ى/g, 'ي')
      .replace(/[^\u0621-\u064a]/g, '')
      .trim();
  }
  function tokenize(text) {
    return String(text || '').split(/\s+/).map(normalizeWord).filter(Boolean);
  }
  function editDistance(a, b) {
    const m = a.length, n = b.length;
    if (Math.abs(m - n) > 2) return 99;
    const dp = Array.from({length: m + 1}, (_, i) => [i, ...Array(n).fill(0)]);
    for (let j = 0; j <= n; j++) dp[0][j] = j;
    for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++)
      dp[i][j] = Math.min(dp[i-1][j] + 1, dp[i][j-1] + 1, dp[i-1][j-1] + (a[i-1] === b[j-1] ? 0 : 1));
    return dp[m][n];
  }
  // بدائل رسم/قراءة شائعة في التعرف الصوتي لا تُعد خطأ تلاوة
  const VARIANTS = [
    ['ملك', 'مالك'], ['صرط', 'صراط', 'الصراط', 'سراط', 'السراط'],
    ['الضالين', 'الظالين'], ['الرحمن', 'الرحمان'],
    ['الذين', 'اللذين'], ['اهدنا', 'اهدينا'],
    ['ذلك', 'ذالك'], ['هذا', 'هاذا'], ['هذه', 'هاذه']
  ];
  function variantMatch(a, b) {
    return VARIANTS.some(g => g.includes(a) && g.includes(b));
  }
  // الحروف المقطعة: تُقرأ أسماء حروف (الم = ألف لام ميم) ويكتبها التعرف كذلك
  const MUQATTA = new Set(['الم','المص','الر','المر','كهيعص','طه','طسم','طس','يس','ص','حم','حمعسق','عسق','ق','ن']);
  const LETTER_NAMES = {
    'ا': ['الف', 'اليف'], 'ل': ['لام'], 'م': ['ميم', 'مين'], 'ص': ['صاد'],
    'ر': ['را', 'راء'], 'ك': ['كاف'], 'ه': ['ها', 'هاء'], 'ي': ['يا', 'ياء'],
    'ع': ['عين'], 'ط': ['طا', 'طاء'], 'س': ['سين'], 'ح': ['حا', 'حاء'],
    'ق': ['قاف'], 'ن': ['نون']
  };
  // صور الحرف الواحد كما قد يكتبها التعرف: الاسم، الاسم مع «ال»، الحرف نفسه
  function nameForms(ch) {
    const forms = new Set([ch]);
    (LETTER_NAMES[ch] || []).forEach(n => { forms.add(n); forms.add('ال' + n); });
    return [...forms].sort((a, b) => b.length - a.length);
  }
  const ALL_NAME_TOKENS = new Set();
  Object.keys(LETTER_NAMES).forEach(ch => nameForms(ch).forEach(f => ALL_NAME_TOKENS.add(f)));
  MUQATTA.forEach(m => {
    ALL_NAME_TOKENS.add(m);
    ALL_NAME_TOKENS.add(m.split('').map(c => (LETTER_NAMES[c] || [c])[0]).join(''));
  });
  function isLetterNameToken(tok) { return ALL_NAME_TOKENS.has(tok); }
  // مطابقة الحروف المقطعة بكل صور كتابة التعرف: أسماء منفصلة أو ملتصقة
  // (ألف لام ميم / ألفلام ميم / الفلامميم)، حروف مفردة (أ ل م / ال م)،
  // سقوط اسم الحرف الأول (لام ميم)، والتصاق آخر اسم بالكلمة التالية (ميمذلك).
  // يعيد {n, carry} أو {partial:true} إن وصلت بداية الأسماء فقط أثناء النطق، أو null.
  function matchMuqatta(spoken, s, expectedNorm, nextNorm) {
    if (!MUQATTA.has(expectedNorm)) return null;
    const letters = expectedNorm.split('');
    let partial = false;
    // بحث بعمق: (حرف، كلمة منطوقة، موضع داخل الكلمة)
    function parse(li, ti, off) {
      if (li >= letters.length) {
        if (off === 0) return { end: ti, carry: '' };
        const rest = spoken[ti].slice(off);
        if (nextNorm && wordsMatch(rest, nextNorm)) return { end: ti + 1, carry: rest };
        return null;
      }
      if (ti >= spoken.length) { if (li > 0) partial = true; return null; }
      const rest = spoken[ti].slice(off);
      for (const form of nameForms(letters[li])) {
        if (rest.startsWith(form)) {
          const noff = off + form.length;
          const r = noff >= spoken[ti].length
            ? parse(li + 1, ti + 1, 0) : parse(li + 1, ti, noff);
          if (r) return r;
        } else if (ti === spoken.length - 1 && form.startsWith(rest) && rest.length >= 2) {
          partial = true; // اسم حرف مقطوع في آخر نتيجة جزئية
        }
      }
      return null;
    }
    // البداية الكاملة، ثم بداية بسقوط اسم الحرف الأول (قطعه التعرف)
    for (const startLi of [0, 1]) {
      if (startLi && letters.length - startLi < 1) continue;
      if (startLi && letters.length - startLi < 2 &&
          !(s + 1 < spoken.length && nextNorm && wordsMatch(spoken[s + 1], nextNorm))) continue;
      const r = parse(startLi, s, 0);
      if (r && r.end > s) return { n: r.end - s, carry: r.carry };
    }
    return partial ? { partial: true } : null;
  }
  function wordsMatch(spoken, expected) {
    if (!spoken || !expected) return false;
    if (spoken === expected) return true;
    if (variantMatch(spoken, expected)) return true;
    // تسامح نطق بسيط: اختلاف حرف واحد في كلمة طويلة، أو بادئة شبه كاملة
    if (expected.length >= 4 && editDistance(spoken, expected) <= 1) return true;
    if (expected.length >= 5 && (expected.startsWith(spoken) || spoken.startsWith(expected)) &&
        Math.abs(spoken.length - expected.length) <= 1) return true;
    return false;
  }
  // كشف الرجوع والإعادة كالمسمّع البشري: القارئ تعثّر فرجع يعيد من أول آية
  // (أو من وسطها). إن طابقت الكلمات المنطوقة عند s تسلسلًا يبدأ عند r قبل
  // الموضع الحالي e، فهذا رجوع لا أخطاء: نرجع بالموضع إلى r ونبدأ المحاولة
  // من هناك. نشترط تسلسلًا واضحًا (٣ كلمات، أو كلمتين من أول آية وما زال
  // الكلام جاريًا) حتى لا يُفسَّر تشابه عابر على أنه رجوع.
  function restartRun(expected, spoken, s, r) {
    let run = 0;
    while (s + run < spoken.length && r + run < expected.length &&
        wordsMatch(spoken[s + run], normalizeWord(expected[r + run].word))) run++;
    return run;
  }
  function findRestart(expected, spoken, s, e) {
    let best = -1, bestRun = 0;
    for (let r = 0; r < e; r++) {
      const ayahStart = r === 0 || expected[r].verse !== expected[r - 1].verse;
      const run = restartRun(expected, spoken, s, r);
      const enough = run >= 3 || (run >= 2 && ayahStart);
      // نفضّل أطول تسلسل، وعند التساوي بداية الآية ثم الموضع الأبكر
      if (enough && (run > bestRun ||
          (run === bestRun && ayahStart && best >= 0 &&
           !(best === 0 || expected[best].verse !== expected[best - 1].verse)))) {
        best = r; bestRun = run;
      }
    }
    return best;
  }
  // expected: [{word, verse}]  spokenText: نص التعرف الصوتي
  // يعيد حالة كل كلمة: correct | wrong | missing | pending + النتيجة
  function align(expected, spokenText) {
    const spoken = tokenize(spokenText);
    const states = expected.map(() => 'pending');
    const pairs = expected.map(() => null); // الكلمة المنطوقة المقابلة في المحاولة الأخيرة
    let e = 0, s = 0, extra = 0, restarts = 0, attemptStart = 0;
    // البسملة في البداية اختيارية في المطابقة: إن بدأ التعرف من بعدها
    // (بدأ الاستماع متأخرًا) لا تُحسب كلماتها ناقصة
    const BASMALA = ['بسم', 'الله', 'الرحمن', 'الرحيم'];
    if (spoken.length && expected.length > 4 &&
        BASMALA.every((w, i) => normalizeWord(expected[i].word) === w) &&
        !wordsMatch(spoken[0], 'بسم')) {
      for (let k = 1; k <= 4; k++) {
        if (wordsMatch(spoken[0], normalizeWord(expected[k].word))) {
          for (let j = 0; j < k; j++) states[j] = 'skipped';
          e = k; break;
        }
      }
    }
    main: while (s < spoken.length && e < expected.length) {
      const cur = normalizeWord(expected[e].word);
      const nextNorm = e + 1 < expected.length ? normalizeWord(expected[e + 1].word) : '';
      if (MUQATTA.has(cur)) {
        let mq = matchMuqatta(spoken, s, cur, nextNorm);
        if (mq && mq.partial) break; // أسماء الحروف تصل تباعًا: لا تُحسب خطأ
        if (!mq) {
          // إعادة بدء التعرف في منتصف المقطعة تكرر البداية: ألف لام / ألف لام ميم
          for (let k = 1; k <= 3 && s + k < spoken.length; k++) {
            if (!isLetterNameToken(spoken[s + k - 1])) break;
            const m2 = matchMuqatta(spoken, s + k, cur, nextNorm);
            if (m2 && m2.partial) break main;
            if (m2) { extra += k; s += k; mq = m2; break; }
          }
        }
        if (mq) {
          states[e] = 'correct'; pairs[e] = spoken[s]; e++; s += mq.n;
          if (mq.carry) spoken.splice(s, 0, mq.carry);
          continue;
        }
      }
      if (wordsMatch(spoken[s], cur)) { states[e] = 'correct'; pairs[e] = spoken[s]; e++; s++; continue; }
      // كلمتان متوقعتان ملتصقتان في كلمة منطوقة واحدة: ذلكالكتاب
      if (nextNorm && spoken[s].length > cur.length && spoken[s].startsWith(cur) &&
          wordsMatch(spoken[s].slice(cur.length), nextNorm)) {
        states[e] = 'correct'; states[e + 1] = 'correct'; pairs[e] = spoken[s]; pairs[e + 1] = spoken[s]; e += 2; s++; continue;
      }
      // تخطي كلمة أو أكثر (حتى نهاية آية): ابحث للأمام
      let found = -1;
      for (let k = e + 1; k < Math.min(expected.length, e + 12); k++) {
        if (wordsMatch(spoken[s], normalizeWord(expected[k].word))) { found = k; break; }
      }
      // رجوع وإعادة: التسلسل المنطوق يطابق موضعًا سابقًا أطول مما يطابق
      // الأمام، فهو رجوع مقصود. نمحو أحكام المحاولة السابقة من موضع الرجوع
      // (بما فيها ما نُسي أو أُخطئ فيه قبل الرجوع) ونكمل من هناك، فلا تُحسب
      // الكلمات المكررة أخطاء. التقدم للأمام يفوز عند التعادل.
      const rBack = e > 0 ? findRestart(expected, spoken, s, e) : -1;
      if (rBack >= 0) {
        const runBack = restartRun(expected, spoken, s, rBack);
        const runFwd = found > e ? restartRun(expected, spoken, s, found) : 0;
        if (runBack > runFwd) {
          for (let k = rBack; k < expected.length; k++) {
            states[k] = 'pending'; pairs[k] = null;
          }
          e = rBack; restarts++; attemptStart = s;
          continue;
        }
      }
      if (found > e) {
        for (let k = e; k < found; k++) { states[k] = 'missing'; pairs[k] = null; }
        states[found] = 'correct'; pairs[found] = spoken[s]; e = found + 1; s++; continue;
      }
      // كلمة زائدة من القارئ لا تقابل شيئًا: تجاهلها إن طابقت التالية
      if (s + 1 < spoken.length && wordsMatch(spoken[s + 1], cur)) { extra++; s++; continue; }
      // تكرار أسماء حروف مقطعة بعد اكتمالها (إعادة بدء التعرف) قبل الكلمة التالية
      for (let k = 1; k <= 4 && s + k < spoken.length; k++) {
        if (!isLetterNameToken(spoken[s + k - 1])) break;
        if (wordsMatch(spoken[s + k], cur)) { extra += k; s += k; continue main; }
      }
      states[e] = 'wrong'; pairs[e] = spoken[s]; e++; s++;
    }
    const done = states.filter(x => x !== 'pending' && x !== 'skipped');
    const correct = states.filter(x => x === 'correct').length;
    const wrong = states.filter(x => x === 'wrong').length;
    const missing = states.filter(x => x === 'missing').length;
    return {
      states, pairs, restarts, attemptStart, position: e, extra,
      correct, wrong, missing,
      errors: wrong + missing,
      accuracy: done.length ? Math.round(100 * correct / done.length) : 100,
      finished: e >= expected.length
    };
  }
  // وضع التسميع: أول كلمة خطأ أو ناقصة هي موضع التوقف، ولا يتقدم بعدها
  function gateIndex(res) {
    if (!res || !res.states) return -1;
    return res.states.findIndex(s => s === 'wrong' || s === 'missing');
  }
  // هل بدأت محاولة الإعادة بالكلمة المطلوبة عند الموضع index؟
  // (تشمل صور الحروف المقطعة وبدائل التعرف عبر align نفسه)
  function checkRetry(expected, index, spokenText) {
    if (!expected || index < 0 || index >= expected.length) return false;
    if (!tokenize(spokenText).length) return false;
    const r = align(expected.slice(index), spokenText);
    return r.states[0] === 'correct';
  }
  // هل النص المنطوق رجوعٌ إلى موضع سابق قبل index؟ يعيد موضع الرجوع أو -1.
  // تستخدمه الواجهة حين يكون القارئ متوقفًا عند كلمة منسية فيرجع يعيد من
  // أول الآية بدل نطق الكلمة المطلوبة وحدها.
  function detectRestart(expected, index, spokenText) {
    if (!expected || index <= 0) return -1;
    const spoken = tokenize(spokenText);
    if (spoken.length < 2) return -1;
    return findRestart(expected, spoken, 0, Math.min(index, expected.length));
  }
  const api = { normalizeWord, tokenize, wordsMatch, align, gateIndex, checkRetry,
    detectRestart };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.CorrectionCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
