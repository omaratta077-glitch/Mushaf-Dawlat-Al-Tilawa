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
    ['ملك', 'مالك'], ['الصراط', 'السراط'], ['صراط', 'سراط'],
    ['الضالين', 'الظالين'], ['الرحمن', 'الرحمان'],
    ['الذين', 'اللذين'], ['اهدنا', 'اهدينا']
  ];
  function variantMatch(a, b) {
    return VARIANTS.some(g => g.includes(a) && g.includes(b));
  }
  // الحروف المقطعة: تُقرأ أسماء حروف (الم = ألف لام ميم) ويكتبها التعرف كذلك
  const MUQATTA = new Set(['الم','المص','الر','المر','كهيعص','طه','طسم','طس','يس','ص','حم','حمعسق','عسق','ق','ن']);
  const LETTER_NAMES = {
    'ا': ['الف'], 'ل': ['لام'], 'م': ['ميم'], 'ص': ['صاد'], 'ر': ['را','راء'],
    'ك': ['كاف'], 'ه': ['ها'], 'ي': ['يا'], 'ع': ['عين'], 'ط': ['طا','طاء'],
    'س': ['سين'], 'ح': ['حا','حاء'], 'ق': ['قاف'], 'ن': ['نون']
  };
  // كم كلمة منطوقة تستهلكها الحروف المقطعة المتوقعة؟ 0 إن لم تطابق
  function matchMuqatta(spoken, s, expectedNorm) {
    if (!MUQATTA.has(expectedNorm)) return 0;
    if (spoken[s] === expectedNorm) return 1;
    let i = s;
    for (const ch of expectedNorm) {
      const names = LETTER_NAMES[ch] || [];
      if (i < spoken.length && names.includes(spoken[i])) { i++; continue; }
      // أسماء ملتصقة في كلمة واحدة: الفلامميم
      const joined = expectedNorm.split('').map(c => (LETTER_NAMES[c] || [''])[0]).join('');
      if (spoken[s] === joined) return 1;
      return 0;
    }
    return i - s;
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
  // expected: [{word, verse}]  spokenText: نص التعرف الصوتي
  // يعيد حالة كل كلمة: correct | wrong | missing | pending + النتيجة
  function align(expected, spokenText) {
    const spoken = tokenize(spokenText);
    const states = expected.map(() => 'pending');
    let e = 0, s = 0, extra = 0;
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
    while (s < spoken.length && e < expected.length) {
      const cur = normalizeWord(expected[e].word);
      // أثناء النطق قد تصل أسماء الحروف تباعًا: ألف لام… فلا تُحسب خطأ قبل اكتمالها
      if (MUQATTA.has(cur) && s < spoken.length) {
        let i = s, ok = true;
        for (const ch of cur) {
          if (i >= spoken.length) break;
          if ((LETTER_NAMES[ch] || []).includes(spoken[i])) i++; else { ok = false; break; }
        }
        if (ok && i >= spoken.length && i > s && i - s < cur.length) break;
      }
      const mq = matchMuqatta(spoken, s, cur);
      if (mq) { states[e] = 'correct'; e++; s += mq; continue; }
      if (wordsMatch(spoken[s], cur)) { states[e] = 'correct'; e++; s++; continue; }
      // تخطي كلمة أو أكثر (حتى نهاية آية): ابحث للأمام
      let found = -1;
      for (let k = e + 1; k < Math.min(expected.length, e + 12); k++) {
        if (wordsMatch(spoken[s], normalizeWord(expected[k].word))) { found = k; break; }
      }
      if (found > e) {
        for (let k = e; k < found; k++) states[k] = 'missing';
        states[found] = 'correct'; e = found + 1; s++; continue;
      }
      // كلمة زائدة من القارئ لا تقابل شيئًا: تجاهلها إن طابقت التالية
      if (s + 1 < spoken.length && wordsMatch(spoken[s + 1], cur)) { extra++; s++; continue; }
      states[e] = 'wrong'; e++; s++;
    }
    const done = states.filter(x => x !== 'pending' && x !== 'skipped');
    const correct = states.filter(x => x === 'correct').length;
    const wrong = states.filter(x => x === 'wrong').length;
    const missing = states.filter(x => x === 'missing').length;
    return {
      states, position: e, extra,
      correct, wrong, missing,
      errors: wrong + missing,
      accuracy: done.length ? Math.round(100 * correct / done.length) : 100,
      finished: e >= expected.length
    };
  }
  const api = { normalizeWord, tokenize, wordsMatch, align };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.CorrectionCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
