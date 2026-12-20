// محرك أحكام التجويد — تحديد المواضع من النص المشكّل + فحص ما يظهر في نص التعرف
// صدق تقني: التعرف الصوتي نصي، فالفحص الفعلي محدود بما يظهر في النص المتعرف
// (استبدال حروف متقاربة المخرج، سقوط حرف مد، رسم يدل على ترك إدغام/إقلاب،
// وقف في غير موضعه). بقية الأحكام إرشاد وتنبيه، لا حكم مؤكد على النطق.
(function (root) {
  'use strict';

  var MARKS = /[\u064b-\u065f\u0670\u06d6-\u06ed\u0640]/;
  var FATHA = '\u064e', DAMMA = '\u064f', KASRA = '\u0650', SHADDA = '\u0651';
  var SUKUN = ['\u0652', '\u06e1'];
  var TANWEEN = ['\u064b', '\u064c', '\u064d', '\u0657', '\u0656', '\u065e', '\u06e2']; // الأخيرة ميم صغيرة علامة إقلاب
  var MADDAH = '\u0653', SUP_ALEF = '\u0670';
  var THROAT = 'ءهعحغخ', IDGHAM_GHUNNA = 'ينمو', IDGHAM_PLAIN = 'لر';
  var QALQALA = 'قطبجد', SHAMSI = 'تثدذرزسشصضطظلن';

  var RULE_INFO = {
    izhar:        { name: 'إظهار حلقي', color: '#2e7d32', how: 'تُنطق النون الساكنة أو التنوين واضحة من مخرجها قبل حرف الحلق، بلا غنة زائدة.' },
    izhar_mutlaq: { name: 'إظهار مطلق', color: '#2e7d32', how: 'نون ساكنة بعدها ياء أو واو في كلمة واحدة: تُظهر النون ولا تُدغم.' },
    idgham_ghunna:{ name: 'إدغام بغنة', color: '#1565c0', how: 'تُدغم النون الساكنة أو التنوين في الحرف التالي مع غنة مقدارها حركتان.' },
    idgham_plain: { name: 'إدغام بلا غنة', color: '#1565c0', how: 'تُدغم النون الساكنة أو التنوين في اللام أو الراء إدغامًا كاملًا بلا غنة.' },
    iqlab:        { name: 'إقلاب', color: '#6a1b9a', how: 'تُقلب النون الساكنة أو التنوين ميمًا مخفاة عند الباء مع غنة.' },
    ikhfa:        { name: 'إخفاء حقيقي', color: '#ef6c00', how: 'تُخفى النون الساكنة أو التنوين عند الحرف التالي مع غنة، وتهيأ اللسان لمخرج الحرف.' },
    ikhfa_shafawi:{ name: 'إخفاء شفوي', color: '#ef6c00', how: 'ميم ساكنة بعدها باء: تُخفى الميم عند الباء مع غنة.' },
    idgham_mithlayn:{ name: 'إدغام مثلين صغير', color: '#1565c0', how: 'ميم ساكنة بعدها ميم متحركة: تُدغم الأولى في الثانية مع غنة.' },
    izhar_shafawi:{ name: 'إظهار شفوي', color: '#2e7d32', how: 'تُنطق الميم الساكنة واضحة عند الحرف التالي، ويُحذر إخفاؤها عند الواو والفاء.' },
    ghunna:       { name: 'غنة مشددة', color: '#ad1457', how: 'نون أو ميم مشددة: غنة أكمل ما تكون، مقدارها حركتان.' },
    qalqala:      { name: 'قلقلة', color: '#00838f', how: 'حرف قلقلة ساكن (قطب جد): اضطراب المخرج حتى يُسمع نبرة قوية، وأقوى عند الوقف.' },
    madd_tabii:   { name: 'مد طبيعي', color: '#5d4037', how: 'حرف مد لا يليه همز ولا سكون: يُمد حركتين.' },
    madd_muttasil:{ name: 'مد متصل', color: '#b71c1c', how: 'حرف مد بعده همزة في الكلمة نفسها: يُمد أربع أو خمس حركات وجوبًا.' },
    madd_munfasil:{ name: 'مد منفصل', color: '#c62828', how: 'حرف مد في آخر كلمة وهمزة في أول التالية: يُمد أربع أو خمس حركات جوازًا.' },
    madd_lazim:   { name: 'مد لازم', color: '#4a148c', how: 'حرف مد بعده سكون أصلي أو حرف مشدد: يُمد ست حركات لزومًا.' },
    madd_arid:    { name: 'مد عارض للسكون', color: '#6d4c41', how: 'حرف مد قبل آخر الكلمة عند الوقف: يجوز قصره حركتين أو توسطه أربعًا أو إشباعه ستًا.' },
    madd_lin:     { name: 'مد لين', color: '#795548', how: 'واو أو ياء ساكنة بعد فتح: تُمد حركتين وصلًا، وعند الوقف كالعارض.' },
    lam_shamsi:   { name: 'لام شمسية', color: '#f9a825', how: 'لام التعريف تُدغم في الحرف الشمسي بعدها ولا تُنطق، مع تشديد الحرف.' },
    lam_qamari:   { name: 'لام قمرية', color: '#9e9d24', how: 'لام التعريف تُنطق واضحة قبل الحرف القمري.' },
    hamzat_wasl:  { name: 'همزة وصل', color: '#616161', how: 'تثبت همزة الوصل عند الابتداء وتسقط في درج الكلام وصلًا.' },
    waqf:         { name: 'علامة وقف', color: '#37474f', how: 'علامة من علامات الوقف في المصحف تدل على حكم الوقف أو الوصل في هذا الموضع.' },
    ra_mufakhama: { name: 'راء مفخمة', color: '#283593', how: 'تُفخم الراء في هذا الموضع: يرتفع مؤخر اللسان ويغلظ الصوت.' },
    ra_muraqaqa:  { name: 'راء مرققة', color: '#00897b', how: 'تُرقق الراء في هذا الموضع: ينخفض مؤخر اللسان ويرق الصوت.' },
    lam_allah_mufakhama: { name: 'لام لفظ الجلالة مفخمة', color: '#283593', how: 'لام اسم الله بعد فتح أو ضم: تُفخم.' },
    lam_allah_muraqaqa:  { name: 'لام لفظ الجلالة مرققة', color: '#00897b', how: 'لام اسم الله بعد كسر: تُرقق.' }
  };
  var RULE_CATEGORY = {
    izhar:'النون الساكنة والتنوين', izhar_mutlaq:'النون الساكنة والتنوين',
    idgham_ghunna:'النون الساكنة والتنوين', idgham_plain:'النون الساكنة والتنوين',
    iqlab:'النون الساكنة والتنوين', ikhfa:'النون الساكنة والتنوين',
    ikhfa_shafawi:'الميم الساكنة', idgham_mithlayn:'الميم الساكنة',
    izhar_shafawi:'الميم الساكنة', ghunna:'الغنة والقلقلة', qalqala:'الغنة والقلقلة',
    madd_tabii:'المدود', madd_muttasil:'المدود', madd_munfasil:'المدود',
    madd_lazim:'المدود', madd_arid:'المدود', madd_lin:'المدود',
    lam_shamsi:'اللامات والراء', lam_qamari:'اللامات والراء',
    ra_mufakhama:'اللامات والراء', ra_muraqaqa:'اللامات والراء',
    lam_allah_mufakhama:'اللامات والراء', lam_allah_muraqaqa:'اللامات والراء',
    hamzat_wasl:'الوقف والابتداء', waqf:'الوقف والابتداء'
  };
  var RULE_AMOUNT = {
    madd_tabii:'حركتان', madd_muttasil:'٤ أو ٥ حركات', madd_munfasil:'٤ أو ٥ حركات',
    madd_lazim:'٦ حركات', madd_arid:'٢ أو ٤ أو ٦ عند الوقف',
    madd_lin:'حركتان، وعند الوقف ٢ أو ٤ أو ٦',
    ghunna:'حركتان', idgham_ghunna:'غنة حركتين', iqlab:'غنة حركتين',
    ikhfa:'غنة حركتين', ikhfa_shafawi:'غنة حركتين', idgham_mithlayn:'غنة حركتين'
  };
  var WAQF_MARKS = {
    '\u06d6': 'الوصل أولى (صلى)', '\u06d7': 'الوقف أولى (قلى)',
    '\u06d8': 'وقف لازم (مـ)', '\u06d9': 'لا وقف (لا)',
    '\u06da': 'وقف جائز (ج)', '\u06db': 'وقف التعانق (∴ يقف على أحدهما)',
    '\u06dc': 'سكتة لطيفة (س)'
  };

  function parseWord(word) {
    var units = [];
    String(word || '').split('').forEach(function (ch) {
      if (MARKS.test(ch) && units.length) units[units.length - 1].marks.push(ch);
      else if (!MARKS.test(ch)) units.push({ letter: ch, marks: [] });
    });
    return units;
  }
  function has(u, m) { return u && u.marks.indexOf(m) >= 0; }
  function vowelOf(u) {
    if (!u) return null;
    if (has(u, FATHA)) return 'a';
    if (has(u, DAMMA)) return 'u';
    if (has(u, KASRA)) return 'i';
    if (TANWEEN.some(function (t) { return has(u, t); })) return 'tanween';
    return null;
  }
  function isSakin(u) {
    return !!u && !vowelOf(u) && !has(u, SHADDA);
  }
  function baseLetter(ch) {
    if ('أإآٱ'.indexOf(ch) >= 0) return 'ء';
    if (ch === 'ؤ' || ch === 'ئ' || ch === 'ء') return 'ء';
    return ch;
  }

  // expected: [{word, verse}] — يعيد مواضع الأحكام مرتبة بموضعها
  function analyze(expected) {
    var words = expected.map(function (e) { return parseWord(e.word); });
    var flat = [];
    words.forEach(function (units, wi) {
      units.forEach(function (u, ci) { flat.push({ u: u, wi: wi, ci: ci }); });
    });
    function nextPronounced(idx) {
      for (var k = idx + 1; k < flat.length; k++) {
        var f = flat[k];
        if (f.u.letter === 'ٱ') continue; // همزة وصل تسقط وصلًا
        // لام شمسية مدغمة: لام ساكنة بعدها حرف مشدد
        if (f.u.letter === 'ل' && isSakin(f.u) && flat[k + 1] && has(flat[k + 1].u, SHADDA)) continue;
        if (f.u.letter === 'ا' && flat[k - 1] && TANWEEN.some(function (t) { return has(flat[k - 1].u, t); })) continue;
        return f;
      }
      return null;
    }
    var rules = [];
    function add(type, wi, detail, checkable) {
      rules.push({
        type: type, name: RULE_INFO[type].name, color: RULE_INFO[type].color,
        how: RULE_INFO[type].how, wordIndex: wi,
        word: expected[wi] ? expected[wi].word : '',
        verse: expected[wi] ? expected[wi].verse : null,
        detail: detail || '', checkable: checkable || 'guidance',
        category: RULE_CATEGORY[type] || 'أحكام أخرى',
        amount: RULE_AMOUNT[type] || ''
      });
    }
    flat.forEach(function (f, idx) {
      var u = f.u, L = u.letter, wi = f.wi;
      var next = nextPronounced(idx);
      var nextL = next ? baseLetter(next.u.letter) : null;

      // علامات الوقف
      u.marks.forEach(function (m) {
        if (WAQF_MARKS[m]) add('waqf', wi, WAQF_MARKS[m], 'partial');
      });
      // همزة وصل
      if (L === 'ٱ') add('hamzat_wasl', wi);
      // لام شمسية / قمرية: ٱل
      if (L === 'ل' && !has(u, SHADDA) && idx > 0 && flat[idx - 1].u.letter === 'ٱ' && flat[idx + 1]) {
        var after = flat[idx + 1].u;
        if (has(after, SHADDA) && SHAMSI.indexOf(after.letter) >= 0) add('lam_shamsi', wi, 'ال' + after.letter);
        else if (after.letter !== 'ل') add('lam_qamari', wi, 'ال' + after.letter);
      }
      // غنة مشددة
      if ((L === 'ن' || L === 'م') && has(u, SHADDA)) add('ghunna', wi, L + 'ّ');
      // أحكام النون الساكنة والتنوين
      var isNoonSakin = L === 'ن' && isSakin(u);
      var isTanween = TANWEEN.some(function (t) { return has(u, t); });
      if ((isNoonSakin || isTanween) && nextL) {
        var src = isTanween ? 'تنوين' : 'نون ساكنة';
        if (THROAT.indexOf(nextL) >= 0) add('izhar', wi, src + ' + ' + nextL);
        else if (nextL === 'ب') add('iqlab', wi, src + ' + ب', 'partial');
        else if (IDGHAM_GHUNNA.indexOf(nextL) >= 0) {
          if (isNoonSakin && next.wi === wi) add('izhar_mutlaq', wi, src + ' + ' + nextL);
          else add('idgham_ghunna', wi, src + ' + ' + nextL, 'partial');
        }
        else if (IDGHAM_PLAIN.indexOf(nextL) >= 0) add('idgham_plain', wi, src + ' + ' + nextL, 'partial');
        else add('ikhfa', wi, src + ' + ' + nextL, 'partial');
      }
      // أحكام الميم الساكنة
      if (L === 'م' && isSakin(u) && nextL && next.wi !== wi) {
        if (nextL === 'ب') add('ikhfa_shafawi', wi, 'م ساكنة + ب');
        else if (nextL === 'م') add('idgham_mithlayn', wi, 'م ساكنة + م', 'partial');
        else add('izhar_shafawi', wi, 'م ساكنة + ' + nextL);
      }
      // قلقلة
      var lastOfVerse = !next || (expected[next.wi] && expected[wi] &&
        expected[next.wi].verse !== expected[wi].verse);
      if (QALQALA.indexOf(L) >= 0 && (SUKUN.some(function (s) { return has(u, s); }) ||
          (lastOfVerse && f.ci === words[wi].length - 1))) {
        add('qalqala', wi, L + (lastOfVerse && f.ci === words[wi].length - 1 ? ' عند الوقف (كبرى)' : ' ساكنة'));
      }
      // المدود
      var prev = flat[idx - 1] && flat[idx - 1].wi === wi ? flat[idx - 1].u : null;
      var isMaddLetter =
        (L === 'ا' || L === 'ى') && prev && vowelOf(prev) === 'a' ||
        L === 'و' && isSakin(u) && prev && vowelOf(prev) === 'u' ||
        L === 'ي' && isSakin(u) && prev && vowelOf(prev) === 'i' ||
        has(u, SUP_ALEF);
      var isLin = (L === 'و' || L === 'ي') && isSakin(u) && prev && vowelOf(prev) === 'a';
      if (has(u, MADDAH) && 'اويىلمنق صعسح'.replace(' ', '').indexOf(L) >= 0 && !isMaddLetter) {
        add('madd_lazim', wi, L + 'ٓ مد حرفي/لازم');
      } else if (isMaddLetter) {
        var afterU = flat[idx + 1] && flat[idx + 1].wi === wi ? flat[idx + 1].u : null;
        if (afterU && baseLetter(afterU.letter) === 'ء') add('madd_muttasil', wi, 'مد + همزة في الكلمة');
        else if (afterU && (has(afterU, SHADDA) || SUKUN.some(function (s) { return has(afterU, s); })))
          add('madd_lazim', wi, 'مد + سكون/تشديد أصلي');
        else if (!afterU && next && baseLetter(next.u.letter) === 'ء' && next.u.letter !== 'ٱ')
          add('madd_munfasil', wi, 'مد في آخر كلمة + همزة');
        else if (afterU && f.ci === words[wi].length - 2 && lastOfVerse)
          add('madd_arid', wi, 'مد قبل آخر الآية عند الوقف');
        else add('madd_tabii', wi, 'حرف مد', 'partial');
      } else if (isLin) {
        add('madd_lin', wi, L + ' ساكنة بعد فتح');
      }
      // الراء تفخيمًا وترقيقًا (قاعدة مبسطة، للاستثناءات ارجع لشيخ)
      if (L === 'ر') {
        var v = vowelOf(u);
        if (v === 'a' || v === 'u' || v === 'tanween') add('ra_mufakhama', wi, 'راء مفتوحة/مضمومة');
        else if (v === 'i') add('ra_muraqaqa', wi, 'راء مكسورة');
        else if (isSakin(u) && prev) {
          var pv = vowelOf(prev);
          if (pv === 'a' || pv === 'u') add('ra_mufakhama', wi, 'راء ساكنة بعد فتح/ضم');
          else if (pv === 'i') add('ra_muraqaqa', wi, 'راء ساكنة بعد كسر');
        }
      }
      // لام لفظ الجلالة
      if (L === 'ل' && has(u, SHADDA) && flat[idx + 1] && flat[idx + 1].u.letter === 'ه') {
        var bi = idx - 1;
        while (bi >= 0 && (flat[bi].u.letter === 'ٱ' ||
          (flat[bi].u.letter === 'ل' && isSakin(flat[bi].u)))) bi--;
        var before = bi >= 0 ? flat[bi].u : null;
        var bv = before ? vowelOf(before) : null;
        if (bv === 'i') add('lam_allah_muraqaqa', wi, 'بعد كسر');
        else if (bv === 'a' || bv === 'u') add('lam_allah_mufakhama', wi, 'بعد فتح/ضم');
        else if (!before) add('lam_allah_mufakhama', wi, 'عند الابتداء بها');
      }
    });
    return rules;
  }

  // ---- فحص ما يظهر في نص التعرف ----
  var MAKHRAJ_PAIRS = [['ض', 'ظ'], ['ذ', 'ز'], ['ث', 'س'], ['ق', 'ك'],
    ['ح', 'ه'], ['ع', 'ء'], ['ط', 'ت'], ['ص', 'س']];
  function normalize(w) {
    if (root.CorrectionCore) return root.CorrectionCore.normalizeWord(w);
    return String(w || '').replace(/[\u064b-\u065f\u0670\u06d6-\u06ed\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
      .replace(/[^\u0621-\u064a]/g, '');
  }
  function pairWords(expected, spokenText) {
    var spoken = String(spokenText || '').split(/\s+/).map(normalize).filter(Boolean);
    var pairs = [], s = 0;
    var match = root.CorrectionCore
      ? root.CorrectionCore.wordsMatch
      : function (a, b) { return a === b; };
    expected.forEach(function (e, ei) {
      var exp = normalize(e.word);
      if (s < spoken.length && match(spoken[s], exp)) { pairs.push({ ei: ei, spoken: spoken[s] }); s++; }
      else if (s < spoken.length && s + 1 < spoken.length && match(spoken[s + 1], exp)) {
        s++; pairs.push({ ei: ei, spoken: spoken[s] }); s++;
      } else if (s < spoken.length) { pairs.push({ ei: ei, spoken: spoken[s] }); s++; }
      else pairs.push({ ei: ei, spoken: null });
    });
    return pairs;
  }

  // يعيد تنبيهات تجويد محتملة من النص المتعرف + ملخص فحص جزئي
  function checkSpoken(expected, spokenText, opts) {
    opts = opts || {};
    var rules = analyze(expected);
    var pairs = pairWords(expected, spokenText);
    var alerts = [];
    var spokenNorm = String(spokenText || '').split(/\s+/).map(normalize).filter(Boolean);

    pairs.forEach(function (p) {
      if (!p.spoken) return;
      var exp = normalize(expected[p.ei].word);
      // استبدال حروف متقاربة المخرج
      MAKHRAJ_PAIRS.forEach(function (pr) {
        if (exp.indexOf(pr[0]) >= 0 && p.spoken.indexOf(pr[0]) < 0 &&
            p.spoken.indexOf(pr[1]) >= 0 && exp.indexOf(pr[1]) < 0) {
          alerts.push({ kind: 'makhraj', category: 'حرف', wordIndex: p.ei,
            text: 'تنبيه مخرج محتمل: «' + expected[p.ei].word + '» سُمعت قريبة من «' +
              p.spoken + '» — راجع نطق حرف ' + pr[0] + ' حتى لا يخرج ' + pr[1] + '.' });
        }
      });
      // سقوط حرف مد: كلمة متوقعة فيها مد وسُمعت أقصر بحرف المد
      var expUnits = parseWord(expected[p.ei].word);
      var hasMadd = expUnits.some(function (u, i) {
        var prev = expUnits[i - 1];
        return has(u, SUP_ALEF) || ((u.letter === 'ا' || u.letter === 'ى') && prev && vowelOf(prev) === 'a') ||
          (u.letter === 'و' && isSakin(u) && prev && vowelOf(prev) === 'u') ||
          (u.letter === 'ي' && isSakin(u) && prev && vowelOf(prev) === 'i');
      });
      var expWritten = expUnits.map(function (u) {
        return normalize(u.letter) + (has(u, SUP_ALEF) ? 'ا' : '');
      }).join('');
      var droppedMadd = expWritten.split('').some(function (ch, i) {
        return 'اوي'.indexOf(ch) >= 0 &&
          expWritten.slice(0, i) + expWritten.slice(i + 1) === p.spoken;
      });
      if (hasMadd && droppedMadd) {
        alerts.push({ kind: 'madd', category: 'مد', wordIndex: p.ei,
          text: 'تنبيه مد محتمل: «' + expected[p.ei].word + '» سُمعت «' + p.spoken +
            '» بلا حرف مد ظاهر — أكمل المد حركتين على الأقل.' });
      }
    });

    // ترك إدغام/إقلاب يظهر في الرسم: نون مكتوبة صريحة قبل حرف الإدغام/الباء
    rules.forEach(function (r) {
      if (['idgham_ghunna', 'idgham_plain', 'iqlab', 'ikhfa'].indexOf(r.type) < 0) return;
      var pair = pairs[r.wordIndex];
      var nextPair = pairs[r.wordIndex + 1];
      if (!pair || !pair.spoken) return;
      var expWord = normalize(expected[r.wordIndex].word);
      // الرسم وحده لا يدل: التعرف يكتب النون حتى مع الإدغام الصحيح.
      // العلامة الحقيقية ظهور حركة بعد النون في السمع (منا بعد) = إظهار.
      var noonVoweled = /ن[اوي]$/.test(pair.spoken) && /ن$/.test(expWord);
      if (noonVoweled && spokenNorm.length > r.wordIndex) {
        alerts.push({ kind: 'idgham', category: r.type === 'iqlab' ? 'إقلاب' : r.type === 'ikhfa' ? 'إخفاء' : 'إدغام', wordIndex: r.wordIndex,
          text: 'تنبيه ' + r.name + ' محتمل عند «' + r.word + '»: ظهرت حركة بعد النون في السمع، ' +
            'تأكد من ' + (r.type === 'iqlab' ? 'قلبها ميمًا مخفاة مع غنة.' :
              r.type === 'ikhfa' ? 'إخفائها مع غنة لا إظهارها.' : 'إدغامها في الحرف التالي.') });
      }
    });

    // وقف داخل الآية في غير موضع وقف
    if (opts.ended && typeof opts.position === 'number' &&
        opts.position > 0 && opts.position < expected.length) {
      var at = expected[opts.position - 1];
      var hasWaqfMark = parseWord(at.word).some(function (u) {
        return u.marks.some(function (m) { return WAQF_MARKS[m]; });
      });
      var verseEnd = !expected[opts.position] ||
        expected[opts.position].verse !== at.verse;
      if (!hasWaqfMark && !verseEnd) {
        alerts.push({ kind: 'waqf', category: 'وقف', wordIndex: opts.position - 1,
          text: 'تنبيه وقف: توقفت عند «' + at.word + '» وهو ليس موضع وقف في الآية — ' +
            'أكمل لموضع وقف أو ارجع كلمة وابدأ منها.' });
      }
    }
    return { rules: rules, alerts: alerts };
  }

  var api = { analyze: analyze, checkSpoken: checkSpoken, RULE_INFO: RULE_INFO };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.TajweedCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
