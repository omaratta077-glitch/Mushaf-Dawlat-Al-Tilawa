// واجهة تصحيح التلاوة — مدمجة في المصحف (موافقة عمر 2026-12-19)، محليًا دون رفع
// تعتمد على CorrectionCore وعلى نص الآيات من بيانات التطبيق Q نفسها.
// الميكروفون: محرك التسميع Golden-Quran/tasmee-engine عبر Device إن توفرت مكتبته
// ونموذجه في التطبيق (يعمل دون اتصال ويحسب الحركات)، وإلا SpeechRecognizer
// عبر Device، وإلا Web Speech API. التجربة اليدوية تبقى على CorrectionCore.
(function () {
  'use strict';
  var PASSAGES = {
    fatiha: { title: 'الفاتحة', sura: 1, from: 1, to: 7 },
    baqara: { title: 'بداية البقرة (١–٥)', sura: 2, from: 1, to: 5 }
  };
  var expected = [], rec = null, listening = false, heardAny = false;
  var rules = [], lastRes = null;
  // وضع التسميع: النص مخفي، والتقدم يتوقف عند أول خطأ أو كلمة منسية
  // حتى يقولها القارئ صحيحة أو يضغط «تكملة» فيتجاوزها محسوبة عليه.
  var tasmee = true, accepted = '', pendingFinal = '', blocked = -1;
  var passed = {}, attempts = 0;
  // محرك التسميع: جلسته هي الحكم (يتابع القارئ عبر الآيات والتكرار)، فلا بوابة
  // توقف فوقه؛ البوابة لوضع التعرف النصي الاحتياطي واليدوي فقط.
  var engineMode = false, engineHeard = false;
  var curSura = 1, curFrom = 1, curTo = 7;
  // إتمام المقطع يوقف التسجيل تلقائيًا ويحفظ النتيجة؛ فتح الشاشة من جديد
  // يعرض آخر نتيجة حتى يبدأ تسميع جديد.
  var finishedSession = false, restoredResult = false;
  var lastErrors = [], lastStats = null, lastHeardText = '';
  var RESULT_KEY = 'tasmeeLastResultV1';
  // جلسة الاستماع مستمرة عبر السكوت مهما طال: إعادة تشغيل التعرف بعد
  // مهلة صمت لا تصفّر العداد ولا النتيجة ولا الموضع، ولا حدّ لعدد
  // المحاولات؛ الاستماع لا يقف إلا إذا أوقفه القارئ بنفسه، أو أتمّ
  // المقطع، أو غادر الشاشة، أو رُفض إذن الميكروفون/غابت الخدمة.
  // التصفير لإعادة الضبط الصريحة أو مقطع جديد فقط.
  var sessionWanted = false, resumeTimer = null, resumeTries = 0;
  // تأخير متدرج بين محاولات إعادة الاستماع: ٧٠٠ms تتضاعف حتى ٣ ثوانٍ
  // كحد أقصى، ويعود للبداية عند وصول أي كلام/نتيجة.
  function resumeDelay() {
    return Math.min(3000, 700 * Math.pow(2, Math.min(resumeTries, 3)));
  }
  function stopBackgroundService() {
    if (window.Device && Device.stopTasmeeService) {
      try { Device.stopTasmeeService(); } catch (e) {}
    }
  }

  function el(id) { return document.getElementById(id); }
  function buildExpected(sura, from, to) {
    var out = [];
    if (typeof Q === 'undefined' || !Q[sura - 1]) return out;
    var total = Q[sura - 1].verses.length;
    from = Math.max(1, Math.min(from, total));
    to = Math.max(from, Math.min(to, total, from + 9)); // حد أقصى ١٠ آيات للتصحيح
    for (var a = from; a <= to; a++) {
      Q[sura - 1].verses[a - 1].text.split(/\s+/).filter(Boolean).forEach(function (w) {
        out.push({ word: w, verse: a });
      });
    }
    return out;
  }
  function ruleColorAt(i) {
    for (var k = 0; k < rules.length; k++)
      if (rules[k].wordIndex === i && rules[k].type !== 'hamzat_wasl') return rules[k].color;
    return '';
  }

  function esc(x) {
    return String(x == null ? '' : x).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  var GROUP_ORDER = ['النون الساكنة والتنوين', 'الميم الساكنة', 'المدود',
    'الغنة والقلقلة', 'اللامات والراء', 'الوقف والابتداء', 'أحكام أخرى'];
  var GROUP_ICON = { 'النون الساكنة والتنوين': 'ن', 'الميم الساكنة': 'م',
    'المدود': 'ٓ', 'الغنة والقلقلة': 'غ', 'اللامات والراء': 'ل',
    'الوقف والابتداء': '۞', 'أحكام أخرى': '۞' };
  function groupRules() {
    var groups = {};
    rules.forEach(function (r) {
      var g = r.category || 'أحكام أخرى';
      (groups[g] = groups[g] || []).push(r);
    });
    return groups;
  }


  function arNum(n) {
    return String(n).replace(/\d/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[d]; });
  }
  // العداد بساعة الحائط لا بعدّ النبضات: إن جمّد النظام مؤقّتات
  // WebView في الخلفية، يلحق العداد بالوقت الحقيقي عند أول نبضة بعدها
  // بدل أن يتأخر أو يتصفّر.
  var timerInt = null, timerSec = 0, timerBase = 0, timerStartedAt = 0;
  function fmtTimer() {
    var m = Math.floor(timerSec / 60), sec = timerSec % 60;
    return (m < 10 ? '0' : '') + m + ':' + (sec < 10 ? '0' : '') + sec;
  }
  function syncHeader() {
    var name = (typeof Q !== 'undefined' && Q[curSura - 1]) ? Q[curSura - 1].name : '';
    if (el('corrSuraName')) el('corrSuraName').textContent = 'سورة ' + name;
    if (el('corrRange')) el('corrRange').textContent =
      'الآيات ' + arNum(curFrom) + ' إلى ' + arNum(curTo);
  }
  window.correctionTogglePicker = function () {
    var pk = el('corrPicker'); if (!pk) return;
    pk.style.display = pk.style.display === 'none' ? 'block' : 'none';
  };
  var verseAudio = null;
  function verseAudioUrl(verse) {
    var pad = function (n) { return ('00' + n).slice(-3); };
    return 'https://everyayah.com/data/Alafasy_128kbps/' +
      pad(curSura) + pad(verse || curFrom) + '.mp3';
  }
  function cachedAyahUrl(verse) {
    if (!window.caches) return Promise.resolve(null);
    return caches.open('ayah-audio-v1')
      .then(function (c) { return c.match(verseAudioUrl(verse)); })
      .then(function (hit) { return hit ? hit.blob() : null; })
      .then(function (b) { return b ? URL.createObjectURL(b) : null; })
      .catch(function () { return null; });
  }
  window.correctionPlayVerse = function (verse) {
    try {
      if (verseAudio && !verseAudio.paused) { verseAudio.pause(); return; }
      cachedAyahUrl(verse).then(function (local) {
        verseAudio = new Audio(local || verseAudioUrl(verse));
        verseAudio.play();
      });
    } catch (e) {
      if (window.D && D.listen) D.listen(curSura);
    }
  };
  var errAudio = null, errBtn = null;
  function verseAudioSources(verse) {
    var pad = function (n) { return ('00' + n).slice(-3); };
    var file = pad(curSura) + pad(verse || curFrom) + '.mp3';
    var global = verse || curFrom;
    if (typeof Q !== 'undefined')
      for (var i = 0; i < curSura - 1; i++) global += Q[i].verses.length;
    return [
      'https://cdn.islamic.network/quran/audio/128/ar.alafasy/' + global + '.mp3',
      'https://everyayah.com/data/Alafasy_128kbps/' + file,
      'https://verses.quran.com/Alafasy/mp3/' + file
    ];
  }
  window.correctionPlayError = function (btn, verse) {
    var label = btn.querySelector('.err-play-label');
    var bar = btn.parentNode.querySelector('.err-progress i');
    if (errAudio && errBtn === btn && !errAudio.paused) {
      errAudio.pause(); label.textContent = '▶ اسمع الآية'; return;
    }
    if (errAudio) { errAudio.pause(); }
    if (errBtn && errBtn !== btn) {
      var old = errBtn.querySelector('.err-play-label');
      if (old) old.textContent = '▶ اسمع الآية';
    }
    errBtn = btn;
    var sources = verseAudioSources(verse), idx = 0;
    label.textContent = '⏳ جارٍ التحميل…';
    cachedAyahUrl(verse).then(function (local) {
      if (local) sources.unshift(local);
      tryNext();
    });
    return;
    function tryNext() {
      if (idx >= sources.length) {
        label.textContent = '⚠️ تعذّر التشغيل، تأكد من الإنترنت وحاول مجددًا';
        return;
      }
      errAudio = new Audio(sources[idx++]);
      errAudio.preload = 'auto';
      errAudio.onplaying = function () { label.textContent = '⏸ إيقاف'; };
      errAudio.onpause = function () {
        if (label.textContent.indexOf('إيقاف') >= 0)
          label.textContent = '▶ اسمع الآية';
      };
      errAudio.onended = function () {
        label.textContent = '▶ اسمعها مرة أخرى';
        if (bar) bar.style.width = '0%';
      };
      errAudio.ontimeupdate = function () {
        if (bar && errAudio.duration)
          bar.style.width = (100 * errAudio.currentTime / errAudio.duration) + '%';
      };
      errAudio.onerror = tryNext;
      var pr = errAudio.play();
      if (pr && pr.catch) pr.catch(function () { tryNext(); });
    }
  };
  function renderRules() {
    var box = el('corrRules'); if (!box) return;
    var groups = groupRules();
    var head = '<div class="corr-sec-head"><h3>أحكام التجويد في المقطع</h3>' +
      '<span class="corr-count">' + rules.length + ' موضعًا</span></div>';
    if (!rules.length) {
      box.innerHTML = head + '<p class="corr-empty">لا أحكام خاصة ظاهرة في هذا المقطع.</p>';
      return;
    }
    var html = head;
    GROUP_ORDER.forEach(function (g) {
      var list = groups[g]; if (!list || !list.length) return;
      var counts = {};
      list.forEach(function (r) { counts[r.name] = (counts[r.name] || 0) + 1; });
      html += '<div class="rule-group"><div class="rule-group-head">' +
        '<span class="rule-group-icon">' + esc(GROUP_ICON[g] || '۞') + '</span>' +
        '<b>' + esc(g) + '</b><span class="corr-count">' + list.length + '</span></div>' +
        '<div class="rule-chips">' + Object.keys(counts).map(function (n) {
          var sample = list.filter(function (r) { return r.name === n; })[0];
          return '<span class="rchip"><i style="background:' + sample.color + '"></i>' +
            esc(n) + ' ×' + counts[n] +
            (sample.amount ? ' · ' + esc(sample.amount) : '') + '</span>';
        }).join('') + '</div>';
      if (tasmee) {
        // أثناء التسميع: الأحكام ومقاديرها وشرحها ظاهرة، والكلمات مخفية حتى لا تُكشف
        var seen = {};
        list.forEach(function (r) {
          if (seen[r.name]) return; seen[r.name] = 1;
          html += '<div class="ritem"><span class="rdot" style="background:' + r.color +
            '"></span><b>' + esc(r.name) + '</b>' +
            (r.amount ? ' <span class="amount">' + esc(r.amount) + '</span>' : '') +
            '<br><small>' + esc(r.how) + '</small></div>';
        });
      } else {
        list.forEach(function (r) {
          html += '<div class="ritem"><span class="rdot" style="background:' + r.color +
            '"></span><b>' + esc(r.name) + '</b> عند «' + esc(r.word) + '»' +
            ' <span class="verse-tag">آية ' + r.verse + '</span>' +
            (r.amount ? ' <span class="amount">' + esc(r.amount) + '</span>' : '') +
            (r.detail ? ' <small>(' + esc(r.detail) + ')</small>' : '') +
            '<br><small>' + esc(r.how) + '</small></div>';
        });
      }
      html += '</div>';
    });
    if (tasmee) html += '<p class="corr-note">الكلمات مخفية أثناء التسميع حتى لا تُكشف؛ ' +
      'أظهر النص لترى موضع كل حكم على كلمته.</p>';
    html += '<p class="corr-note">الفحص الفعلي لما يظهر في الصوت/النص، وبقية الأحكام ' +
      'تنبيه قبل القراءة ولا تغني عن التلقي على شيخ متقن.</p>';
    box.innerHTML = html;
  }
  function render(res) {
    var html = '', last = 0;
    if (tasmee && expected.length) {
      // سطر العنوان الأخضر كما في الصورة: الآية الأولى (البسملة في الفاتحة)
      var firstVerse = expected[0].verse;
      html += '<div class="corr-headline">' + expected
        .filter(function (x) { return x.verse === firstVerse; })
        .map(function (x) { return esc(x.word); }).join(' ') + '</div>';
    }
    expected.forEach(function (item, i) {
      if (tasmee && item.verse === expected[0].verse) return;
      if (item.verse !== last) {
        if (last) html += ' <span class="verse-num">۝' + arNum(last) + '</span> ';
        last = item.verse;
      }
      var st = res ? res.states[i] : 'pending';
      if (passed[i]) st = 'passed';
      var cur = (blocked === i) || (res && i === res.position && !res.finished && blocked < 0)
        ? ' current' : '';
      var rc = ruleColorAt(i);
      // بعد الإتمام أو عند عرض النتيجة الأخيرة يظهر النص كاملًا بالتشكيل
      var showAll = finishedSession || restoredResult || (res && res.finished);
      var hidden = tasmee && !showAll && st !== 'correct' && st !== 'passed' &&
        st !== 'skipped' &&
        !(engineMode && (st === 'wrong' || st === 'harakat'));
      if (hidden && blocked !== i) {
        // أشرطة الكلمات الرمادية كما في الصورة
        var w = Math.min(120, Math.max(44, item.word.length * 13));
        html += '<span class="cw bar' + cur + '" style="width:' + w + 'px"></span> ';
        return;
      }
      var shown = hidden ? '؟' : item.word;
      html += '<span class="cw ' + st + cur + (hidden ? ' hidden-word' : '') + '"' +
        (!hidden && rc ? ' style="border-bottom:3px solid ' + rc + '"' : '') + '>' +
        esc(shown) + '</span> ';
    });
    if (last && !tasmee) html += ' <span class="verse-num">۝' + arNum(last) + '</span>';
    el('corrPage').innerHTML = html;
  }
  function canonicalPrefix(upto) {
    return expected.slice(0, upto).map(function (x) { return x.word; }).join(' ');
  }
  function showGate(kind) {
    var w = expected[blocked].word;
    el('corrGate').innerHTML = '<b>توقف هنا.</b> ' +
      (kind === 'missing' ? 'نسيت كلمة، والكلمة المطلوبة: ' : 'الكلمة الصحيحة: ') +
      '<span class="gate-word">«' + w + '»</span><br>' +
      'قلها صحيحة لتكمل، أو اضغط «تكملة» لتجاوزها وتُحسب عليك.' +
      '<div class="err-audio"><span class="err-audio-label">🎧 اسمع الآية بصوت الشيخ مشاري راشد العفاسي</span>' +
      '<button class="err-play-btn" onclick="correctionPlayError(this,' +
      expected[blocked].verse + ')"><span class="err-play-label">▶ اسمع الآية</span></button>' +
      '<div class="err-progress"><i></i></div></div>';
    el('corrGateBox').style.display = 'block';
    el('corrStatus').textContent = 'في انتظار الكلمة المطلوبة…';
  }
  function hideGate() {
    if (el('corrGateBox')) el('corrGateBox').style.display = 'none';
  }

  // [لون الأيقونة، خلفية باستيل، رمز] بنفس روح الصورة
  var ERR_STYLE = {
    'كلمة': ['#c62828', '#fdecec', 'ك'], 'حرف': ['#d35400', '#fdeee2', 'ح'],
    'مد': ['#e05252', '#fde8e8', '<svg viewBox="0 0 24 24" width="26" height="26"><path d="M3 9 Q6 5 9 9 T15 9 T21 9 M3 15 Q6 11 9 15 T15 15 T21 15" fill="none" stroke="#e05252" stroke-width="2.2" stroke-linecap="round"/></svg>'], 'سكون': ['#455a64', '#e8eef0', 'ۡ'],
    'إدغام': ['#1565c0', '#e3f0fb', 'د'], 'إخفاء': ['#ef6c00', '#fff1e0', 'خ'],
    'إقلاب': ['#6a1b9a', '#f3e8fb', 'ق'], 'غنة': ['#c49002', '#fdf3d7', '≈'],
    'قلقلة': ['#00838f', '#e0f4f6', 'ق'], 'تشكيل': ['#b45309', '#fdf0e0', 'َ'],
    'وقف': ['#455a64', '#e8eef0', '۞'], 'تجاوز': ['#b8860b', '#faf0d7', '↷']
  };
  function ayahText(verse) {
    try {
      if (typeof Q !== 'undefined' && Q[curSura - 1] && verse)
        return Q[curSura - 1].verses[verse - 1].text;
    } catch (err) {}
    return '';
  }
  function errCard(e) {
    var st = ERR_STYLE[e.category] || ERR_STYLE['كلمة'];
    return '<div class="err-card" aria-label="خطأ ' + esc(e.category) + '">' +
      '<span class="err-icon" style="background:' + st[1] + ';color:' + st[0] + '">' +
      st[2] + '</span><div class="err-body">' +
      '<div class="err-top"><b>خطأ في ' + esc(e.category) + '</b>' +
      (e.verse ? '<span class="verse-tag">آية ' + arNum(e.verse) + '</span>' : '') + '</div>' +
      '<p class="err-explain">' + esc(e.explain) + '</p>' +
      '<div class="err-word">«' + esc(e.word) + '»' +
      (e.spoken ? ' <span class="err-spoken">سُمعت: «' + esc(e.spoken) + '»</span>' : '') +
      '</div>' +
      (ayahText(e.verse) ? '<div class="err-ayah"><small>الآية بالتشكيل: </small>' +
        esc(ayahText(e.verse)) + '</div>' : '') +
      (e.fix ? '<p class="err-fix">الصواب: ' + esc(e.fix) + '</p>' : '') +
      '</div>' +
      '<div class="err-audio"><span class="err-audio-label">🎧 اسمعها صحيحة بصوت الشيخ مشاري راشد العفاسي · آية ' +
      arNum(e.verse || curFrom) + '</span>' +
      '<button class="err-play-btn" onclick="correctionPlayError(this,' +
      (e.verse || curFrom) + ')"><span class="err-play-label">▶ اسمع الآية</span></button>' +
      '<div class="err-progress"><i></i></div></div></div>';
  }
  function renderErrors(list, emptyText) {
    var box = el('corrErrors'); if (!box) return;
    var head = '<h3 class="corr-errors-title">الأخطاء والتصحيح</h3>';
    box.innerHTML = head + (list.length ? list.map(errCard).join('')
      : '<p class="corr-empty">' + esc(emptyText ||
        'لا أخطاء ظاهرة حتى الآن. أكمل بهدوء.') + '</p>');
  }
  function renderStats(correct, wrong, missing, acc, doneCount) {
    var map = { corrStatCorrect: arNum(correct), corrStatWrong: arNum(wrong),
      corrStatMissing: arNum(missing), corrStatAcc: arNum(acc) + '٪' };
    Object.keys(map).forEach(function (id) {
      if (el(id)) el(id).textContent = map[id];
    });
    if (el('corrAccRing') && el('corrAccRing').style.setProperty)
      el('corrAccRing').style.setProperty('--acc', acc);
    var total = expected.length || 1;
    var pct = Math.min(100, Math.round(100 * (doneCount || 0) / total));
    if (el('corrProgressFill')) el('corrProgressFill').style.width = pct + '%';
    if (el('corrProgressText'))
      el('corrProgressText').textContent = arNum(doneCount || 0) + ' من ' + arNum(total) + ' كلمة';
  }
  // قرين منطوق تقريبي لكل كلمة متوقعة لتصنيف الخطأ وشرحه
  function spokenPairs(text, res) {
    if (res && res.pairs) return res.pairs;
    var spoken = window.CorrectionCore ? CorrectionCore.tokenize(text) : [];
    var pairs = [], si = 0;
    expected.forEach(function (item, i) {
      var exp = CorrectionCore.normalizeWord(item.word);
      if (si < spoken.length && CorrectionCore.wordsMatch(spoken[si], exp)) {
        pairs[i] = spoken[si]; si++;
      } else if (si + 1 < spoken.length &&
          CorrectionCore.wordsMatch(spoken[si + 1], exp)) {
        pairs[i] = null; si += 2; // كلمة منسية ثم صحيحة
      } else if (si < spoken.length) { pairs[i] = spoken[si]; si++; }
      else pairs[i] = null;
    });
    return pairs;
  }
  function diffKind(expNorm, spoken) {
    if (!spoken) return 'كلمة';
    if (Math.abs(expNorm.length - spoken.length) <= 1) {
      var diff = 0, a = expNorm, b = spoken;
      var i = 0, j = 0;
      while (i < a.length && j < b.length) {
        if (a[i] === b[j]) { i++; j++; }
        else { diff++; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } }
      }
      diff += (a.length - i) + (b.length - j);
      if (diff <= 1) return 'حرف';
    }
    return 'كلمة';
  }
  function hasSakin(word) { return /[\u0652\u06e1]/.test(word); }
  function classifyTextErrors(res, text, alerts) {
    var list = [], seen = {};
    var pairs = spokenPairs(text || '', res);
    (alerts || []).forEach(function (a) {
      var i = a.wordIndex;
      list.push({ category: a.category || 'حرف', word: expected[i] ? expected[i].word : '',
        verse: expected[i] ? expected[i].verse : null, spoken: pairs[i] || '',
        explain: a.text.replace(/^تنبيه [^:]+:\s*/, '').replace(/^تنبيه وقف:\s*/, ''),
        fix: 'أعد الكلمة ببطء مع الحكم، ثم أكمل.' });
      seen[i + ':' + (a.category || '')] = 1;
    });
    expected.forEach(function (item, i) {
      var st = passed[i] ? 'passed' : res.states[i];
      if (st !== 'wrong' && st !== 'missing' && st !== 'passed') return;
      var spoken = pairs[i] || '';
      var expNorm = CorrectionCore.normalizeWord(item.word);
      var wordRules = rules.filter(function (r) { return r.wordIndex === i; });
      if (st === 'passed') {
        list.push({ category: 'تجاوز', word: item.word, verse: item.verse, spoken: '',
          explain: 'تجاوزت هذه الكلمة بضغط «تكملة»، فحُسبت عليك.',
          fix: 'راجعها وحدها ثم أعد المقطع من أوله.' });
        return;
      }
      if (st === 'missing') {
        list.push({ category: 'كلمة', word: item.word, verse: item.verse, spoken: '',
          explain: 'هذه الكلمة لم تُقل؛ قفزتَ إلى ما بعدها.',
          fix: 'قلها في موضعها ثم أكمل، ولا تستعجل الانتقال.' });
        return;
      }
      // خطأ كلمة: صنّفه بالأحكام الواقعة عليها وبصورة ما سُمع
      var idghamRule = wordRules.filter(function (r) {
        return ['idgham_ghunna', 'idgham_plain', 'iqlab', 'ikhfa'].indexOf(r.type) >= 0;
      })[0];
      var maddRule = wordRules.filter(function (r) {
        return r.type.indexOf('madd_') === 0;
      })[0];
      var droppedMadd = maddRule && spoken && expNorm.split('').some(function (ch, k) {
        return 'اوي'.indexOf(ch) >= 0 &&
          expNorm.slice(0, k) + expNorm.slice(k + 1) === spoken;
      });
      if (idghamRule && /ن[اوي]$/.test(spoken) && !seen[i + ':إدغام'] &&
          !seen[i + ':إخفاء'] && !seen[i + ':إقلاب']) {
        var cat = idghamRule.type === 'iqlab' ? 'إقلاب'
          : idghamRule.type === 'ikhfa' ? 'إخفاء' : 'إدغام';
        list.push({ category: cat, word: item.word, verse: item.verse, spoken: spoken,
          explain: 'ظهرت حركة بعد النون فبانت كأنها مظهرة، والحكم هنا ' +
            idghamRule.name + '. ' + idghamRule.how,
          fix: 'لا تُظهر النون؛ طبّق ' + idghamRule.name + ' ثم أكمل.' });
      } else if (droppedMadd && !seen[i + ':مد']) {
        list.push({ category: 'مد', word: item.word, verse: item.verse, spoken: spoken,
          explain: 'سقط حرف المد أو قُصّر، والحكم ' + maddRule.name +
            (maddRule.amount ? ' ومقداره ' + maddRule.amount : '') + '.',
          fix: maddRule.how });
      } else if (hasSakin(item.word) && spoken.length === expNorm.length + 1 &&
          'اوي'.indexOf(spoken[spoken.length - 1]) >= 0) {
        list.push({ category: 'سكون', word: item.word, verse: item.verse, spoken: spoken,
          explain: 'في الكلمة حرف ساكن، وسُمعت زيادة صوت بعده كأن السكون حُرّك.',
          fix: 'قف على الحرف الساكن بلا حركة زائدة، ثم انتقل لما بعده.' });
      } else if (!alerts || !alerts.some(function (a) { return a.wordIndex === i; })) {
        var kind = diffKind(expNorm, spoken);
        list.push({ category: kind, word: item.word, verse: item.verse, spoken: spoken,
          explain: kind === 'حرف'
            ? 'اختلف حرف واحد عما في المصحف، فتغيّرت الكلمة.'
            : 'الكلمة التي وصلت مختلفة عن كلمة المصحف في هذا الموضع.',
          fix: 'انظر الكلمة الصحيحة «' + item.word + '» وقلها كما هي ثم أكمل.' });
      }
    });
    return list;
  }
  function saveResult() {
    if (!lastRes || !lastStats || !heardAny) return;
    try {
      localStorage.setItem(RESULT_KEY, JSON.stringify({
        sura: curSura, from: curFrom, to: curTo,
        states: lastRes.states, position: lastRes.position,
        finished: !!lastRes.finished, stats: lastStats,
        errors: lastErrors, heard: lastHeardText, at: Date.now()
      }));
    } catch (e) {}
  }
  function loadResult() {
    try { return JSON.parse(localStorage.getItem(RESULT_KEY) || 'null'); }
    catch (e) { return null; }
  }
  function clearSavedResult() {
    try { localStorage.removeItem(RESULT_KEY); } catch (e) {}
  }
  function stopListeningOnly() {
    sessionWanted = false;
    if (resumeTimer) { clearTimeout(resumeTimer); resumeTimer = null; }
    if (window.Device && Device.stopTasmee) { try { Device.stopTasmee(); } catch (e) {} }
    if (window.Device && Device.stopCorrection) { try { Device.stopCorrection(); } catch (e) {} }
    if (rec && listening) { try { rec.stop(); } catch (e) {} }
    stopBackgroundService();
    setLive(false);
  }
  function updateNextSeg() {
    var box = el('corrNextSeg'); if (!box) return;
    var total = (typeof Q !== 'undefined' && Q[curSura - 1])
      ? Q[curSura - 1].verses.length : curTo;
    if (finishedSession && curTo < total) {
      box.style.display = 'block';
      el('corrNextSegBtn').textContent = 'المقطع التالي: الآيات ' +
        arNum(curTo + 1) + ' إلى ' + arNum(Math.min(total, curTo + 10)) + ' ←';
    } else box.style.display = 'none';
  }
  // انتهى المقطع المحدد: أوقف التسجيل من نفسك واحفظ النتيجة كما هي
  function finishSession() {
    if (finishedSession) return;
    finishedSession = true;
    stopListeningOnly();
    saveResult();
    updateNextSeg();
  }
  function restoreResult(saved) {
    if (!saved || !saved.states || saved.states.length !== expected.length) return false;
    restoredResult = true;
    finishedSession = !!saved.finished;
    heardAny = true;
    lastRes = { states: saved.states, position: saved.position || 0,
      correct: saved.stats.correct, wrong: saved.stats.wrong,
      missing: saved.stats.missing, harakat: saved.stats.harakat || 0,
      finished: !!saved.finished };
    lastErrors = saved.errors || []; lastStats = saved.stats;
    lastHeardText = saved.heard || '';
    render(lastRes);
    renderErrors(lastErrors, 'لا أخطاء في نتيجتك الأخيرة. أحسنت 🌿');
    renderStats(saved.stats.correct,
      saved.stats.wrong + (saved.stats.harakat || 0),
      saved.stats.missing + (saved.stats.passed || 0), saved.stats.acc,
      Math.min(expected.length, saved.position || 0));
    el('corrHeard').textContent = lastHeardText || '—';
    el('corrStatus').textContent = 'نتيجتك الأخيرة في هذا المقطع (الدقة ' +
      saved.stats.acc + '٪). اضغط الميكروفون لبدء تسميع جديد.';
    updateNextSeg();
    return true;
  }
  function display(res, text) {
    lastRes = res;
    render(res);
    var upcoming = tasmee ? [] : rules.filter(function (r) {
      return r.wordIndex >= res.position && r.wordIndex <= res.position + 2 &&
        r.type !== 'hamzat_wasl';
    }).slice(0, 3);
    el('corrNext').textContent = text && upcoming.length && !res.finished
      ? 'انتبه للحكم القادم: ' + upcoming.map(function (r) {
          return r.name + ' عند «' + r.word + '»'; }).join(' · ')
      : '';
    var tjAlerts = [];
    // بعد رجوع وإعادة، أحكام التجويد تُفحص على المحاولة الأخيرة فقط
    var effText = text;
    if (text && res.attemptStart && window.CorrectionCore)
      effText = CorrectionCore.tokenize(text).slice(res.attemptStart).join(' ');
    if (effText && window.TajweedCore) {
      tjAlerts = TajweedCore.checkSpoken(expected, effText,
        { ended: !listening, position: res.position }).alerts;
    }
    if (el('corrTajweed')) el('corrTajweed').innerHTML = '';
    var errList = classifyTextErrors(res, text, tjAlerts);
    if (tasmee && !res.finished && blocked >= 0) {
      // أثناء التسميع لا نكشف إلا كلمة التوقف التي ظهرت أصلًا في التنبيه
      errList = errList.filter(function (e) {
        return e.word === expected[blocked].word;
      });
      renderErrors(errList, 'توقف عند الكلمة المطلوبة وقلها صحيحة لتكمل.');
    } else if (tasmee && !res.finished) {
      renderErrors([], text
        ? 'أحسنت، لا خطأ يوقفك حتى الآن. تفاصيل الأخطاء تظهر عند إظهار النص أو إتمام المقطع.'
        : 'اضغط الميكروفون واقرأ من حفظك، وستظهر أخطاؤك مصنفة هنا.');
    } else {
      renderErrors(errList);
    }
    var passedCount = Object.keys(passed).length;
    var correct = Math.max(0, res.correct - passedCount);
    var done = correct + res.wrong + res.missing + passedCount;
    var acc = done ? Math.round(100 * correct / done) : 100;
    el('corrResult').textContent = text || passedCount
      ? 'النتيجة: صح ' + correct + ' · خطأ ' + res.wrong +
        ' · ناقص ' + res.missing + ' · تجاوزتها ' + passedCount + ' · الدقة ' + acc + '٪'
      : '';
    renderStats(correct, res.wrong, res.missing + passedCount, acc,
      Math.min(expected.length, res.position));
    lastErrors = errList; lastHeardText = text || lastHeardText;
    lastStats = { correct: correct, wrong: res.wrong, missing: res.missing,
      harakat: 0, passed: passedCount, acc: acc };
    if (res.finished && blocked < 0) {
      el('corrStatus').textContent = 'أتممت المقطع، وتوقف التسجيل. الدقة ' + acc +
        '٪. النتيجة محفوظة هنا حتى تبدأ تسميعًا جديدًا.';
      finishSession();
    }
  }
  // segment: نص جديد من التعرف؛ isFinal=false للنتيجة الجزئية أثناء الكلام
  function evaluate(segment, isFinal) {
    if (finishedSession) return; // نتائج متأخرة بعد الإتمام لا تغيّر النتيجة
    if (segment && segment.trim()) heardAny = true;
    if (isFinal) pendingFinal = (pendingFinal + ' ' + segment).trim();
    var tail = isFinal ? pendingFinal : (pendingFinal + ' ' + segment).trim();
    el('corrHeard').textContent = (accepted + ' ' + tail).trim() || '— لم يصل نص بعد —';
    if (tasmee && blocked >= 0) {
      if (!isFinal) { display(CorrectionCore.align(expected, accepted), accepted); return; }
      // رجع يعيد من أول الآية (أو قبلها) بدل الكلمة المطلوبة وحدها:
      // هذا رجوع كالمسمّع البشري، نرجع معه ولا نحسب التكرار خطأ.
      var rBack = CorrectionCore.detectRestart
        ? CorrectionCore.detectRestart(expected, blocked, pendingFinal) : -1;
      if (rBack >= 0 && rBack < blocked) {
        var seg = pendingFinal; pendingFinal = '';
        Object.keys(passed).forEach(function (k) { if (+k >= rBack) delete passed[k]; });
        accepted = canonicalPrefix(rBack);
        blocked = -1; attempts = 0; hideGate();
        el('corrStatus').textContent =
          'لاحظت رجوعك وإعادتك، أكمل من حيث رجعت — التكرار لا يُحسب خطأ.';
        evaluate(seg, true);
        return;
      }
      if (CorrectionCore.checkRetry(expected, blocked, pendingFinal)) {
        accepted = (accepted + ' ' + pendingFinal).trim();
        pendingFinal = ''; blocked = -1; attempts = 0; hideGate();
        el('corrStatus').textContent = 'أحسنت، أكمل.';
        evaluate('', true);
      } else {
        attempts++; pendingFinal = '';
        showGate(lastRes && lastRes.states[blocked] === 'missing' ? 'missing' : 'wrong');
        el('corrStatus').textContent = 'لم تصل الكلمة المطلوبة بعد (محاولة ' + attempts +
          '). قلها من جديد أو اضغط «تكملة».';
        display(CorrectionCore.align(expected, accepted), accepted);
      }
      return;
    }
    var full = (accepted + ' ' + tail).trim();
    var res = CorrectionCore.align(expected, full);
    if (tasmee && isFinal) {
      var gate = CorrectionCore.gateIndex(res);
      if (gate >= 0 && !passed[gate]) {
        blocked = gate; attempts = 0;
        accepted = canonicalPrefix(gate); pendingFinal = '';
        var kind = res.states[gate];
        display(CorrectionCore.align(expected, accepted), accepted);
        showGate(kind);
        return;
      }
      accepted = full; pendingFinal = '';
    }
    display(res, full);
    if (res.restarts > 0 && !res.finished)
      el('corrStatus').textContent =
        'لاحظت رجوعك وإعادتك، أكمل من حيث رجعت — التكرار لا يُحسب خطأ.';
  }
  window.correctionPass = function () { // «تكملة»: تجاوز الكلمة وتُحسب على القارئ
    if (blocked < 0) return;
    passed[blocked] = true;
    accepted = (accepted + ' ' + expected[blocked].word).trim();
    blocked = -1; attempts = 0; hideGate();
    el('corrStatus').textContent = 'تجاوزنا الكلمة. أكمل من بعدها.';
    evaluate('', true);
  };
  window.correctionRetryWord = function () { // «إعادة الكلمة»: مسح المحاولة والانتظار
    if (blocked < 0) return;
    pendingFinal = '';
    el('corrHeard').textContent = accepted || '— لم يصل نص بعد —';
    el('corrStatus').textContent = 'قل الكلمة المطلوبة من جديد: «' +
      expected[blocked].word + '»';
  };
  function syncModeButtons() {
    if (el('corrToggle'))
      el('corrToggle').textContent = tasmee ? 'إظهار النص' : 'إخفاء النص (تسميع)';
    if (el('modeTasmee')) el('modeTasmee').classList.toggle('on', tasmee);
    if (el('modeReview')) el('modeReview').classList.toggle('on', !tasmee);
  }
  window.correctionSetMode = function (wantTasmee) {
    if (tasmee === !!wantTasmee) { syncModeButtons(); return; }
    window.correctionToggleText();
  };
  window.correctionToggleText = function () {
    tasmee = !tasmee;
    syncModeButtons();
    if (!tasmee) { blocked = -1; hideGate(); }
    renderRules();
    if (engineMode) { // جلسة المحرك مستمرة؛ لا إعادة حساب نصية تمحو أحكامه
      if (lastRes) render(lastRes);
      el('corrStatus').textContent = tasmee
        ? 'وضع التسميع: النص مخفي، اقرأ من حفظك.'
        : 'النص ظاهر: وضع القراءة والمراجعة.';
      return;
    }
    evaluate('', true);
    el('corrStatus').textContent = tasmee
      ? 'وضع التسميع: النص مخفي، اقرأ من حفظك.'
      : 'النص ظاهر: وضع القراءة والمراجعة.';
  };
  function stopEngine() {
    if (window.Device && Device.stopTasmee) { try { Device.stopTasmee(); } catch (e) {} }
    engineMode = false; engineHeard = false;
  }
  function resetAll() {
    sessionWanted = false; resumeTries = 0;
    if (resumeTimer) { clearTimeout(resumeTimer); resumeTimer = null; }
    if (engineMode) stopEngine(); // جلسة جديدة تحتاج بدءًا جديدًا
    setLive(false);
    if (window.Device && Device.stopCorrection) {
      try { Device.stopCorrection(); } catch (e) {}
    }
    stopBackgroundService();
    accepted = ''; pendingFinal = ''; blocked = -1; passed = {}; attempts = 0;
    heardAny = false; finishedSession = false; restoredResult = false;
    lastRes = null; lastErrors = []; lastStats = null; lastHeardText = '';
    if (el('corrNextSeg')) el('corrNextSeg').style.display = 'none';
    el('corrHeard').textContent = '— لم يصل نص بعد —'; el('corrResult').textContent = '';
    if (el('corrNext')) el('corrNext').textContent = '';
    if (el('corrTajweed')) el('corrTajweed').innerHTML = '';
    renderErrors([], 'اضغط الميكروفون واقرأ من حفظك، وستظهر أخطاؤك مصنفة هنا.');
    renderStats(0, 0, 0, 100, 0);
    timerSec = 0; timerBase = 0; timerStartedAt = 0;
    if (el('corrTimer')) el('corrTimer').textContent = fmtTimer();
    hideGate();
    el('corrStatus').textContent = tasmee
      ? 'وضع التسميع: النص مخفي. اضغط الميكروفون واقرأ من حفظك.'
      : 'اضغط الميكروفون وابدأ القراءة';
    render(null);
  }
  window.correctionSelect = function (key) {
    var p = PASSAGES[key];
    if (el('corrSura')) {
      el('corrSura').value = p.sura; el('corrFrom').value = p.from; el('corrTo').value = p.to;
    }
    el('selFatiha').classList.toggle('on', key === 'fatiha');
    el('selBaqara').classList.toggle('on', key === 'baqara');
    window.correctionApply();
  };
  window.correctionApply = function () {
    // التسميع يشمل السور كلها (١–١١٤) وأي مدى آيات؛ المقطع الواحد حتى
    // ١٠ آيات لحدّ المحرك، ثم «المقطع التالي» يكمل من حيث وقفت.
    var sura = Math.max(1, Math.min(114, parseInt(el('corrSura').value, 10) || 1));
    var total = (typeof Q !== 'undefined' && Q[sura - 1])
      ? Q[sura - 1].verses.length : 1;
    var from = Math.max(1, Math.min(total, parseInt(el('corrFrom').value, 10) || 1));
    var to = Math.max(from, Math.min(total, from + 9,
      parseInt(el('corrTo').value, 10) || from));
    el('corrSura').value = sura; el('corrFrom').value = from; el('corrTo').value = to;
    curSura = sura; curFrom = from; curTo = to;
    expected = buildExpected(sura, from, to);
    if (expected.length) { // حدود فعلية بعد قصّ buildExpected لنهاية السورة/١٠ آيات
      curFrom = expected[0].verse; curTo = expected[expected.length - 1].verse;
    }
    rules = window.TajweedCore ? TajweedCore.analyze(expected) : [];
    syncHeader();
    resetAll();
    renderRules();
  };
  window.correctionNextSegment = function () {
    var total = (typeof Q !== 'undefined' && Q[curSura - 1])
      ? Q[curSura - 1].verses.length : curTo;
    if (curTo >= total) {
      el('corrStatus').textContent = 'وصلت لآخر السورة. أحسنت 🌿';
      return;
    }
    clearSavedResult();
    el('corrFrom').value = curTo + 1;
    el('corrTo').value = Math.min(total, curTo + 10);
    window.correctionApply();
    el('corrStatus').textContent = 'المقطع التالي جاهز. اضغط الميكروفون وأكمل.';
  };
  window.correctionManual = function () {
    if (engineMode) { stopEngine(); setLive(false); }
    if (finishedSession || restoredResult) { clearSavedResult(); resetAll(); }
    evaluate(el('corrManual').value, true);
    el('corrManual').value = '';
  };
  window.correctionReset = function () { clearSavedResult(); resetAll(); };
  function setLive(on) {
    listening = on;
    var b = el('corrMic'); if (b) b.classList.toggle('live', on);
    var card = el('corrMainCard'); if (card) card.classList.toggle('listening', on);
    if (on) {
      // لا تصفير هنا أبدًا: setLive(true) تُستدعى عند كل إعادة تشغيل
      // للتعرف بعد سكوت، والعداد يكمل من حيث وقف. التصفير في resetAll فقط.
      if (el('corrTimer')) el('corrTimer').textContent = fmtTimer();
      if (timerInt) return; // العداد شغال أصلًا، يكمل بلا انقطاع
      timerBase = timerSec;
      timerStartedAt = Date.now();
      timerInt = setInterval(function () {
        timerSec = timerBase +
          Math.floor((Date.now() - timerStartedAt) / 1000);
        if (el('corrTimer')) el('corrTimer').textContent = fmtTimer();
      }, 1000);
      if (timerInt && timerInt.unref) timerInt.unref();
    } else if (timerInt) {
      // تجميد العداد عند قيمته الحقيقية لحظة الإيقاف الصريح
      timerSec = timerBase +
        Math.floor((Date.now() - timerStartedAt) / 1000);
      timerBase = timerSec; timerStartedAt = 0;
      clearInterval(timerInt); timerInt = null;
      if (el('corrTimer')) el('corrTimer').textContent = fmtTimer();
    }
  }
  var REASONS = { VOWEL: 'حركة قصيرة خاطئة', MADD: 'مدّ ناقص أو مقصّر',
    GHUNNAH: 'غنة ناقصة', QALQALAH: 'قلقلة ناقصة عند الوقف' };
  var REASON_CARD = {
    VOWEL: { category: 'تشكيل', explain: 'حركة قصيرة (فتحة/ضمة/كسرة) لم تُنطق كما هي، فاختلف تشكيل الكلمة.',
      fix: 'أعد الكلمة ببطء واضبط كل حركة فيها.' },
    MADD: { category: 'مد', explain: 'المد هنا ناقص أو مقصّر عن مقداره.',
      fix: 'أكمل المد لمقداره: الطبيعي حركتان، والمتصل/المنفصل ٤ أو ٥، واللازم ٦.' },
    GHUNNAH: { category: 'غنة', explain: 'الغنة هنا ناقصة؛ لم تخرج من الخيشوم بمقدارها.',
      fix: 'أعطِ الغنة حركتين كاملتين من الخيشوم.' },
    QALQALAH: { category: 'قلقلة', explain: 'حرف القلقلة لم يُنبَر عند سكونه/الوقف عليه.',
      fix: 'حرّك مخرج الحرف نبرة واضحة بلا إضافة حركة كاملة.' }
  };
  // نتائج محرك التسميع من جسر أندرويد: {ayahs:[{ayah,complete,words:[{text,
  // spoken,status:PENDING|CURRENT|CORRECT|HARAKAT|WRONG,reason,excluded}]}]}
  function displayEngine(payload, complete) {
    var flat = [];
    (payload.ayahs || []).forEach(function (a) {
      (a.words || []).forEach(function (w) { flat.push({ ayah: a.ayah, w: w }); });
    });
    if (flat.length !== expected.length) { // اختلاف تقسيم الكلمات: لا تخمين
      stopEngine();
      sessionWanted = false;
      el('corrStatus').textContent = 'اختلف تقسيم كلمات هذا المقطع عن جدول المحرك، ' +
        'فانتقلنا للتعرف الاحتياطي. اضغط الميكروفون للمتابعة.';
      setLive(false);
      stopBackgroundService();
      return;
    }
    var states = [], correct = 0, wrong = 0, harakat = 0, position = flat.length;
    var heard = [], notes = [], engineErrors = [];
    flat.forEach(function (item, i) {
      var st = String(item.w.status || 'PENDING').toLowerCase();
      if (item.w.excluded) st = 'skipped';
      if (st === 'current') { st = 'pending'; if (position === flat.length) position = i; }
      if (st === 'pending' && position === flat.length) position = i;
      states.push(st);
      if (item.w.excluded) return;
      if (st === 'correct') { correct++; heard.push(expected[i].word); }
      if (st === 'wrong' || st === 'harakat') {
        if (st === 'wrong') wrong++; else harakat++;
        heard.push(item.w.spoken || '؟');
        notes.push('الآية ' + item.ayah + ': «' + expected[i].word + '»' +
          (item.w.spoken ? ' سُمعت «' + item.w.spoken + '»' : '') +
          (st === 'harakat' ? ' (' + (REASONS[item.w.reason] || 'حركات') + ')' : ''));
        var rc = REASON_CARD[item.w.reason];
        var wordRulesE = rules.filter(function (r) { return r.wordIndex === i; });
        var idgE = wordRulesE.filter(function (r) {
          return ['idgham_ghunna', 'idgham_plain', 'iqlab', 'ikhfa'].indexOf(r.type) >= 0;
        })[0];
        if (rc) {
          engineErrors.push({ category: rc.category, word: expected[i].word,
            verse: item.ayah, spoken: item.w.spoken || '',
            explain: rc.explain, fix: rc.fix });
        } else if (idgE && st === 'wrong') {
          engineErrors.push({ category: idgE.type === 'iqlab' ? 'إقلاب'
              : idgE.type === 'ikhfa' ? 'إخفاء' : 'إدغام',
            word: expected[i].word, verse: item.ayah, spoken: item.w.spoken || '',
            explain: 'الحكم في هذا الموضع ' + idgE.name + '. ' + idgE.how,
            fix: 'أعد الموضع مطبقًا ' + idgE.name + ' ثم أكمل.' });
        } else {
          var kindE = diffKind(CorrectionCore.normalizeWord(expected[i].word),
            CorrectionCore.normalizeWord(item.w.spoken || ''));
          engineErrors.push({ category: kindE, word: expected[i].word,
            verse: item.ayah, spoken: item.w.spoken || '',
            explain: kindE === 'حرف'
              ? 'اختلف حرف واحد عما في المصحف.'
              : 'الكلمة المنطوقة مختلفة عن كلمة المصحف هنا.',
            fix: 'قل «' + expected[i].word + '» كما هي؛ المحرك يتابعك ولا يعدّ التكرار خطأ.' });
        }
      }
    });
    if (correct + wrong + harakat) { engineHeard = true; heardAny = true; }
    var res = { states: states, position: position, correct: correct, wrong: wrong,
      missing: 0, harakat: harakat, finished: !!complete };
    lastRes = res;
    blocked = -1; hideGate();
    render(res);
    el('corrHeard').textContent = heard.length ? heard.join(' ')
      : '— محرك التسميع يستمع دون اتصال —';
    if (el('corrNext')) el('corrNext').textContent = '';
    if (el('corrTajweed')) el('corrTajweed').innerHTML = '';
    renderErrors(engineErrors, engineHeard
      ? 'لا أخطاء ظاهرة حتى الآن. أكمل بهدوء.'
      : 'اضغط الميكروفون واقرأ من حفظك، وستظهر أخطاؤك مصنفة هنا.');
    var done = correct + wrong + harakat;
    var acc = done ? Math.round(100 * correct / done) : 100;
    el('corrResult').textContent = done
      ? 'النتيجة: صح ' + correct + ' · خطأ ' + wrong + ' · حركات ' + harakat +
        ' · الدقة ' + acc + '٪'
      : '';
    renderStats(correct, wrong + harakat, 0, acc, done);
    lastErrors = engineErrors;
    lastHeardText = heard.join(' ') || lastHeardText;
    lastStats = { correct: correct, wrong: wrong, missing: 0,
      harakat: harakat, passed: 0, acc: acc };
    el('corrStatus').textContent = complete
      ? 'أتممت المقطع، وتوقف التسجيل. الدقة ' + acc +
        '٪. النتيجة محفوظة هنا حتى تبدأ تسميعًا جديدًا.'
      : (listening ? 'محرك التسميع يستمع… اقرأ من حفظك.'
        : 'توقف الاستماع. النتيجة أعلاه، واضغط الميكروفون للمتابعة.');
    if (complete) { setLive(false); engineMode = false; finishSession(); }
  }
  window.correctionTasmeeProgress = function (json, currentAyah, complete) {
    if (!el('corrPage') || !engineMode) return;
    try { displayEngine(JSON.parse(json), !!complete); } catch (e) {}
  };
  window.correctionTasmeeReady = function () {
    if (el('corrStatus') && engineMode)
      el('corrStatus').textContent = 'ابدأ القراءة الآن (محرك التسميع، دون اتصال)';
  };
  window.correctionTasmeeError = function (message, canFallback) {
    var wasEngine = engineMode, hadHeard = engineHeard;
    stopEngine();
    if (!el('corrStatus')) return;
    if (wasEngine && canFallback && !hadHeard && listening &&
        window.Device && Device.startCorrection) {
      el('corrStatus').textContent = message + ' انتقلنا للتعرف الاحتياطي، ابدأ القراءة.';
      Device.startCorrection();
      return;
    }
    sessionWanted = false;
    setLive(false);
    stopBackgroundService();
    el('corrStatus').textContent = heardAny
      ? 'توقف الاستماع. النتيجة أعلاه، واضغط الميكروفون للمتابعة.'
      : message;
  };
  // يستدعيها جسر أندرويد (Main.java) بنتائج SpeechRecognizer
  window.correctionNativeResult = function (text, isFinal) {
    if (!el('corrPage')) return;
    if (text && text.trim()) resumeTries = 0;
    evaluate(text, !!isFinal);
  };
  window.correctionNativeReady = function () {
    resumeTries = 0;
    if (el('corrStatus')) el('corrStatus').textContent =
      heardAny ? 'أكمل من حيث وقفت…' : 'ابدأ القراءة الآن';
  };
  // السكوت (أو انقطاع عابر) أنهى جلسة التعرف: نعيد الاستماع وحدنا
  // بلا حدّ للمحاولات والعداد والنتيجة والموضع كما هم. لا نتوقف إلا
  // لرفض إذن الميكروفون أو غياب خدمة التعرف أصلًا؛ ما عدا ذلك
  // (صمت/لا تطابق/مهلة/شبكة/خادم/عميل/صوت) إعادة محاولة دائمة
  // بتأخير متدرج حتى يوقفها القارئ بنفسه.
  function autoResume(message) {
    if (!sessionWanted || finishedSession || !el('corrStatus')) return false;
    if (message && (message.indexOf('إذن الميكروفون') >= 0 ||
        message.indexOf('غير متاحة') >= 0 ||
        message.indexOf('غير متاح') >= 0)) return false;
    var delay = resumeDelay();
    resumeTries++;
    setLive(true); // العداد يكمل أثناء فجوة إعادة التشغيل
    el('corrStatus').textContent = 'سكتَّ لحظة… أنا سامعك، أكمل من حيث وقفت.';
    if (resumeTimer) clearTimeout(resumeTimer);
    resumeTimer = setTimeout(function () {
      resumeTimer = null;
      if (!sessionWanted || finishedSession) return;
      if (window.Device && Device.startCorrection) Device.startCorrection();
    }, delay);
    if (resumeTimer && resumeTimer.unref) resumeTimer.unref();
    return true;
  }
  window.correctionNativeError = function (message) {
    if (!el('corrStatus') || finishedSession) {
      setLive(false); stopBackgroundService(); return;
    }
    if (autoResume(message)) return;
    sessionWanted = false;
    setLive(false);
    stopBackgroundService();
    // خطأ بعد وصول نتائج لا يلغي نتيجة ناجحة ولا يصفّر العداد
    el('corrStatus').textContent = heardAny
      ? 'توقف الاستماع. نتيجتك وعدادك محفوظان، واضغط الميكروفون للمتابعة من حيث وقفت.'
      : message;
  };
  window.correctionNativeEnd = function () {
    if (finishedSession) { setLive(false); stopBackgroundService(); return; }
    if (autoResume('')) return;
    sessionWanted = false;
    setLive(false);
    stopBackgroundService();
    saveResult();
    if (el('corrStatus')) el('corrStatus').textContent =
      'توقف الاستماع. النتيجة محفوظة، واضغط الميكروفون للمتابعة.';
  };
  window.correctionStop = function () {
    sessionWanted = false;
    if (resumeTimer) { clearTimeout(resumeTimer); resumeTimer = null; }
    var wasListening = listening;
    setLive(false);
    saveResult(); // مغادرة الشاشة لا تضيّع النتيجة
    if (engineMode) stopEngine();
    if (window.Device && Device.stopCorrection) { try { Device.stopCorrection(); } catch (e) {} }
    if (rec && wasListening) { try { rec.stop(); } catch (e) {} }
    stopBackgroundService();
    if (errAudio) { try { errAudio.pause(); } catch (e) {} }
    if (verseAudio) { try { verseAudio.pause(); } catch (e) {} }
    listening = false;
  };
  // زر «إيقاف» في إشعار الخلفية: إيقاف صريح من القارئ نفسه، فينتهي
  // الاستماع والخدمة، وتبقى النتيجة والعداد محفوظين للمتابعة.
  window.correctionStopFromNotification = function () {
    window.correctionStop();
    if (el('corrStatus')) el('corrStatus').textContent =
      'توقف الاستماع. النتيجة محفوظة، واضغط الميكروفون للمتابعة.';
  };
  function groupedWords() {
    var groups = [], lastVerse = -1;
    expected.forEach(function (item) {
      if (item.verse !== lastVerse) { groups.push([]); lastVerse = item.verse; }
      groups[groups.length - 1].push(item.word);
    });
    return groups;
  }
  // يبدأ محرك التسميع إن توفر وطابق تقسيم كلماته نص الواجهة آيةً آية؛ وإلا false
  function tryStartEngine() {
    if (!window.Device || !Device.startTasmee || !Device.tasmeeAvailable) return false;
    try { if (!Device.tasmeeAvailable()) return false; } catch (e) { return false; }
    var groups = groupedWords();
    if (Device.tasmeeWordCounts) {
      var counts = null;
      try { counts = JSON.parse(Device.tasmeeWordCounts(curSura, curFrom, curTo) || 'null'); }
      catch (e) { counts = null; }
      if (!counts || counts.length !== groups.length) return false;
      for (var i = 0; i < groups.length; i++)
        if (counts[i] !== groups[i].length) return false;
    }
    engineMode = true; engineHeard = false;
    var ok = false;
    try { ok = Device.startTasmee(curSura, curFrom, curTo, JSON.stringify(groups)); }
    catch (e) { ok = false; }
    if (!ok) { engineMode = false; return false; }
    return true;
  }
  window.correctionOpen = function (sura, from, to) {
    view(7, window.correctionView());
    var saved = loadResult();
    if (sura && from) {
      el('corrSura').value = Math.max(1, Math.min(114, sura));
      el('corrFrom').value = Math.max(1, from);
      el('corrTo').value = Math.max(from, to || from);
      window.correctionApply();
      if (saved && saved.sura === curSura && saved.from === curFrom &&
          saved.to === curTo) restoreResult(saved);
    } else if (saved && saved.sura) {
      // إعادة الفتح: آخر نتيجة كما تركها حتى يبدأ تسميعًا جديدًا
      el('corrSura').value = saved.sura;
      el('corrFrom').value = saved.from;
      el('corrTo').value = saved.to;
      window.correctionApply();
      if (!restoreResult(saved)) window.correctionSelect('fatiha');
    } else {
      window.correctionSelect('fatiha');
    }
  };
  window.correctionMic = function () {
    if (window.Device && (Device.startCorrection || Device.startTasmee)) {
      if (listening) {
        sessionWanted = false;
        if (resumeTimer) { clearTimeout(resumeTimer); resumeTimer = null; }
        // إيقاف المحرك يبقي engineMode لقبول حكمه النهائي على آخر مقطع صوتي
        if (engineMode && Device.stopTasmee) { try { Device.stopTasmee(); } catch (e) {} }
        else if (Device.stopCorrection) Device.stopCorrection();
        stopBackgroundService();
        setLive(false); saveResult();
        el('corrStatus').textContent =
          'توقف الاستماع. النتيجة محفوظة، واضغط الميكروفون للمتابعة.'; return;
      }
      if (finishedSession || restoredResult ||
          (lastRes && lastRes.finished)) {
        clearSavedResult(); resetAll(); // بدء جديد يمحو النتيجة المعروضة
      }
      sessionWanted = true; resumeTries = 0;
      setLive(true);
      if (tryStartEngine()) {
        el('corrStatus').textContent =
          'جارٍ تجهيز محرك التسميع (نموذج محلي دون اتصال)… انتظر «ابدأ القراءة»';
        return;
      }
      if (!Device.startCorrection) {
        sessionWanted = false;
        setLive(false);
        el('corrStatus').textContent =
          'التعرف الصوتي غير متاح في هذه البيئة. جرّب التجربة اليدوية.';
        return;
      }
      el('corrStatus').textContent = 'جارٍ تجهيز الميكروفون… انتظر «ابدأ القراءة»';
      Device.startCorrection();
      return;
    }
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      el('corrStatus').textContent =
        'التعرف الصوتي غير متاح في هذه البيئة. جرّب التجربة اليدوية.';
      return;
    }
    if (listening) {
      sessionWanted = false;
      if (resumeTimer) { clearTimeout(resumeTimer); resumeTimer = null; }
      rec.stop(); setLive(false); saveResult(); return;
    }
    if (finishedSession || restoredResult) { clearSavedResult(); resetAll(); }
    sessionWanted = true; resumeTries = 0;
    var webFatal = false; // إذن/ميكروفون: رسالة الخطأ تبقى ولا يمحوها onend
    function startWebRec() {
      rec = new SR(); rec.lang = 'ar-SA'; rec.continuous = true; rec.interimResults = true;
      rec.onresult = function (e) {
        resumeTries = 0;
        for (var i = e.resultIndex; i < e.results.length; i++) {
          evaluate(e.results[i][0].transcript, e.results[i].isFinal);
        }
      };
      rec.onstart = function () {
        el('corrStatus').textContent = heardAny ? 'أكمل من حيث وقفت…' : 'ابدأ القراءة الآن';
      };
      rec.onerror = function (e) {
        if (e.error === 'not-allowed' || e.error === 'service-not-allowed' ||
            e.error === 'audio-capture') {
          // إذن مرفوض أو ميكروفون غير متاح: توقف صريح بلا حلقة محاولات
          webFatal = true;
          sessionWanted = false; setLive(false);
          el('corrStatus').textContent =
            'تعذّر التعرف الصوتي (' + e.error + '). تأكد من إذن الميكروفون والاتصال، أو استخدم الإدخال اليدوي.';
        }
        // no-speech/aborted/network: onend يعيد التشغيل وحده بلا تصفير
        // وبلا حدّ للمحاولات، حتى يوقفه القارئ بنفسه
      };
      rec.onend = function () {
        if (finishedSession) { setLive(false); return; }
        if (sessionWanted) {
          var delay = resumeDelay();
          resumeTries++;
          setLive(true); // العداد والنتيجة والموضع كما هم عبر السكوت
          el('corrStatus').textContent = 'سكتَّ لحظة… أنا سامعك، أكمل من حيث وقفت.';
          if (resumeTimer) clearTimeout(resumeTimer);
          resumeTimer = setTimeout(function () {
            resumeTimer = null;
            if (sessionWanted && !finishedSession) startWebRec();
          }, delay);
          if (resumeTimer && resumeTimer.unref) resumeTimer.unref();
          return;
        }
        setLive(false);
        saveResult();
        if (!webFatal) el('corrStatus').textContent =
          'توقف الاستماع. النتيجة محفوظة، واضغط الميكروفون للمتابعة.';
      };
      try {
        rec.start(); setLive(true);
        el('corrStatus').textContent = 'جارٍ تجهيز الميكروفون… انتظر «ابدأ القراءة»';
      } catch (err) {
        // بدء متعثر لحظيًا (جلسة سابقة تُغلق): إعادة محاولة بتأخير
        // متدرج بدل إيقاف الجلسة، ما دام القارئ لم يوقفها بنفسه
        if (!sessionWanted || finishedSession) { setLive(false); return; }
        var retryDelay = resumeDelay();
        resumeTries++;
        setLive(true);
        if (resumeTimer) clearTimeout(resumeTimer);
        resumeTimer = setTimeout(function () {
          resumeTimer = null;
          if (sessionWanted && !finishedSession) startWebRec();
        }, retryDelay);
        if (resumeTimer && resumeTimer.unref) resumeTimer.unref();
      }
    }
    startWebRec();
  };
  window.correctionView = function () {
    var suraOpts = (typeof Q !== 'undefined' ? Q : []).map(function (s, i) {
      return '<option value="' + (i + 1) + '">' + (i + 1) + ' - ' + s.name + '</option>';
    }).join('');
    var mushafSvg =
      '<svg class="corr-mushaf" viewBox="0 0 200 150" aria-hidden="true">' +
      '<path d="M100 108 L38 132 L62 140 L100 122 L138 140 L162 132 Z" fill="#8a5a12"/>' +
      '<path d="M52 128 L100 108 L148 128 L140 138 L100 120 L60 138 Z" fill="#c69a3f"/>' +
      '<path d="M100 34 C78 20 48 16 24 24 L24 96 C48 88 78 92 100 106 Z" fill="#5a3712" stroke="#e8cf8a" stroke-width="3"/>' +
      '<path d="M100 34 C122 20 152 16 176 24 L176 96 C152 88 122 92 100 106 Z" fill="#5a3712" stroke="#e8cf8a" stroke-width="3"/>' +
      '<path d="M100 42 C82 30 56 26 34 32 L34 88 C56 82 82 86 100 98 Z" fill="#fdf8ea"/>' +
      '<path d="M100 42 C118 30 144 26 166 32 L166 88 C144 82 118 86 100 98 Z" fill="#fdf8ea"/>' +
      '<circle cx="66" cy="62" r="15" fill="none" stroke="#b8860b" stroke-width="2.5"/>' +
      '<circle cx="134" cy="62" r="15" fill="none" stroke="#b8860b" stroke-width="2.5"/>' +
      '<path d="M66 50 L70 62 L66 74 L62 62 Z M54 62 L66 58 L78 62 L66 66 Z" fill="#8a5a12"/>' +
      '<path d="M134 50 L138 62 L134 74 L130 62 Z M122 62 L134 58 L146 62 L134 66 Z" fill="#8a5a12"/>' +
      '<path d="M100 34 L100 106" stroke="#d4af37" stroke-width="3"/></svg>';
    var eyeOpen = '<svg viewBox="0 0 24 24" class="mode-eye"><path d="M2 12 C5 5 9 3 12 3 C15 3 19 5 22 12 C19 19 15 21 12 21 C9 21 5 19 2 12 Z" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="3.2" fill="currentColor"/></svg>';
    var eyeClosed = '<svg viewBox="0 0 24 24" class="mode-eye"><path d="M2 12 C5 5 9 3 12 3 C15 3 19 5 22 12 C19 19 15 21 12 21 C9 21 5 19 2 12 Z" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="3.2" fill="currentColor"/><path d="M4 20 L20 4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
    var waves = '<span class="corr-waves" aria-hidden="true">' +
      [6, 12, 20, 30, 20, 12, 6].map(function (h) {
        return '<i style="height:' + h + 'px"></i>';
      }).join('') + '</span>';
    return '<div class="corrwrap">' +
      '<header class="corr-hero">' + mushafSvg +
      '<button class="corr-back" aria-label="رجوع" onclick="back()">›</button>' +
      '<h2>التسميع والتصحيح</h2>' +
      '<button class="corr-sura-pick" onclick="correctionTogglePicker()">' +
      '<span id="corrSuraName">سورة الفاتحة</span><span class="corr-chevron">⌄</span></button>' +
      '<p id="corrRange" class="corr-range">الآيات ١ إلى ٧</p></header>' +

      '<section id="corrPicker" class="corr-card corr-picker" style="display:none">' +
      '<div class="corr-presets">' +
      '<button id="selFatiha" class="on" onclick="correctionSelect(\'fatiha\')">سورة الفاتحة</button>' +
      '<button id="selBaqara" onclick="correctionSelect(\'baqara\')">بداية البقرة (١–٥)</button></div>' +
      '<div class="corr-controls"><select id="corrSura" aria-label="السورة">' + suraOpts + '</select>' +
      '<label>من<input id="corrFrom" type="number" min="1" value="1"></label>' +
      '<label>إلى<input id="corrTo" type="number" min="1" value="7"></label>' +
      '<button class="corr-apply" onclick="correctionApply()">تطبيق</button></div>' +
      '<p class="corr-note">التسميع يشمل السور كلها (١–١١٤). المقطع الواحد حتى ' +
      '١٠ آيات، وبعد إتمامه يوقف التسجيل وحده وتظهر «المقطع التالي» للإكمال. ' +
      'وإن رجعت تعيد من أول آية أو وسطها فالتكرار لا يُحسب خطأ.</p>' +
      '<button id="corrToggle" class="corr-toggle" onclick="correctionToggleText()">' +
      (tasmee ? 'إظهار النص' : 'إخفاء النص (تسميع)') + '</button></section>' +

      '<div class="corr-mode" role="group" aria-label="وضع القراءة">' +
      '<button id="modeTasmee" class="' + (tasmee ? 'on' : '') +
      '" onclick="correctionSetMode(true)">تسميع ' + eyeClosed + '</button>' +
      '<button id="modeReview" class="' + (!tasmee ? 'on' : '') +
      '" onclick="correctionSetMode(false)">مراجعة ' + eyeOpen + '</button></div>' +

      '<section id="corrMainCard" class="corr-main-card">' +
      '<span class="corner tl"></span><span class="corner tr"></span>' +
      '<span class="corner bl"></span><span class="corner br"></span>' +
       '<div class="corr-orn"><i></i><span class="corr-orn-star"></span><i></i></div>' +
      '<div id="corrPage" class="verse center corr-page"></div>' +
      '<section id="corrGateBox" class="corr-gate" style="display:none">' +
      '<p id="corrGate"></p><div class="row center">' +
      '<button onclick="correctionRetryWord()">إعادة الكلمة</button>' +
      '<button onclick="correctionPass()">تكملة</button></div></section>' +
      '<p id="corrNext" class="center"></p>' +
      '<div class="corr-mic-row">' + waves +
      '<button id="corrMic" onclick="correctionMic()" aria-label="الميكروفون">' +
      '<svg viewBox="0 0 24 24"><rect x="9" y="2.5" width="6" height="11" rx="3" fill="#fff"/>' +
      '<path d="M5.5 11 a6.5 6.5 0 0 0 13 0" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/>' +
      '<path d="M12 17.5 L12 21 M8.5 21 L15.5 21" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg></button>' +
      waves + '</div>' +
      '<p id="corrStatus" class="center">اضغط الميكروفون وابدأ القراءة</p>' +
      '<div id="corrNextSeg" style="display:none;margin-top:10px">' +
      '<button id="corrNextSegBtn" class="corr-apply" style="width:100%" ' +
      'onclick="correctionNextSegment()">المقطع التالي ←</button></div>' +
      '<p id="corrTimer" class="corr-timer">00:00</p>' +
      '<div class="corr-progress" hidden><div id="corrProgressFill"></div></div>' +
      '<p id="corrProgressText" hidden>٠ من ٠ كلمة</p>' +
      '<p id="corrResult" hidden></p></section>' +

      '<section class="corr-stats-card"><div class="corr-stats">' +
      '<div class="stat acc"><div id="corrAccRing" class="acc-ring" style="--acc:100">' +
      '<b id="corrStatAcc">١٠٠٪</b></div><span>الدقة</span></div>' +
      '<div class="stat ok"><b id="corrStatCorrect">٠</b><span>صحيح</span></div>' +
      '<div class="stat bad"><b id="corrStatWrong">٠</b><span>أخطاء</span></div>' +
      '<div class="stat miss"><b id="corrStatMissing">٠</b><span>تجاوز</span></div>' +
      '</div></section>' +

      '<section id="corrErrors"></section>' +
      '<section id="corrRules" class="corr-card"></section>' +
      '<section id="corrTajweed"></section>' +

      '<details class="corr-card corr-details"><summary>النص كما وصله التعرف الصوتي</summary>' +
      '<div class="corr-heard"><p id="corrHeard">— لم يصل نص بعد —</p></div></details>' +
      '<details class="corr-card corr-details"><summary>إدخال النص يدويًا بدون ميكروفون</summary>' +
      '<textarea id="corrManual" rows="3" placeholder="اكتب أو الصق ما قرأته هنا"></textarea>' +
      '<div class="row"><button onclick="correctionManual()">تصحيح النص</button>' +
      '<button onclick="correctionReset()">إعادة</button></div></details>' +
      '<p class="corr-attrib">محرك التسميع المحلي دون اتصال إن توفر في التطبيق، وإلا تعرف الجهاز. ' +
      'Tasmee model by Golden Quran (github.com/Golden-Quran/tasmee-engine), CC BY-SA 4.0.</p>' +
      '</div>' +
      '<style>' +
      '.corrwrap{margin:-8px -4px 0;padding:0 14px calc(var(--sab,0px) + 170px);display:flex;flex-direction:column;gap:14px;background:#faf6ec}' +
      /* الترويسة الخضراء المنحنية */
      '.corr-hero{position:relative;overflow:hidden;color:#fff;margin:0 -14px;padding:26px 22px 44px;' +
      'background:radial-gradient(circle at 88% 0,rgba(255,236,180,.45),transparent 45%),' +
      'repeating-linear-gradient(45deg,rgba(255,240,200,.07) 0 2px,transparent 2px 26px),' +
      'repeating-linear-gradient(-45deg,rgba(255,240,200,.07) 0 2px,transparent 2px 26px),' +
      'linear-gradient(160deg,#b8860b,#8a5a12 45%,#5a3712 80%,#3a220c);' +
      'border-radius:0 0 50% 50%/0 0 44px 44px;border-bottom:3px solid #e8cf8a;' +
      'box-shadow:0 16px 34px rgba(90,55,18,.40)}' +
      '.corr-hero h2{margin:0;color:#fff7e8;text-shadow:0 2px 10px rgba(58,34,12,.45);font-size:31px;font-weight:800;line-height:1.35}' +
      '.corr-back{position:absolute;top:20px;inset-inline-start:14px;background:transparent;border:0;' +
      'color:#fff7e8;font-size:34px;line-height:1;padding:2px 8px;min-height:0}' +
      '.corr-mushaf{position:absolute;left:6px;bottom:16px;width:148px;height:auto;filter:drop-shadow(0 8px 14px rgba(0,0,0,.35))}' +
      '.corr-sura-pick{display:flex;align-items:center;gap:8px;background:transparent;border:0;color:#fff7e8;' +
      'font-size:23px;font-weight:700;padding:6px 0 0;min-height:0}' +
      '.corr-chevron{width:11px;height:11px;border-inline-end:2.5px solid #f3d98b;border-bottom:2.5px solid #f3d98b;transform:rotate(45deg) translateY(-2px)}' +
      '.corr-range{margin:2px 0 0;color:#f0dcab;font-size:16.5px}' +
      /* مفتاح تسميع/مراجعة */
      '.corr-mode{display:grid;grid-template-columns:1fr 1fr;gap:0;background:#fff;' +
      'border:1px solid #e7ddc4;border-radius:20px;padding:5px;box-shadow:0 6px 18px rgba(101,66,18,.10)}' +
      '.corr-mode button{display:flex;align-items:center;justify-content:center;gap:9px;background:transparent;' +
      'border:0;border-radius:16px;font-weight:700;font-size:19px;color:#064e3b;padding:13px 6px;min-height:0}' +
      '.corr-mode button.on{background:linear-gradient(160deg,#0a6b4a,#064e3b);color:#fff;' +
      'box-shadow:0 6px 16px rgba(6,78,59,.35)}' +
      '.mode-eye{width:25px;height:25px}' +
      /* البطاقة الرئيسية */
      '.corr-main-card{position:relative;background:#fff;border:1px solid #eee3c8;border-radius:26px;' +
      'padding:20px 18px 18px;box-shadow:0 12px 30px rgba(101,66,18,.13);text-align:center}' +
      '.corner{position:absolute;width:34px;height:34px;border-color:#c69a3f;border-style:solid;opacity:.85}' +
      '.corner.tl{top:10px;left:10px;border-width:2px 0 0 2px;border-top-left-radius:14px}' +
      '.corner.tr{top:10px;right:10px;border-width:2px 2px 0 0;border-top-right-radius:14px}' +
      '.corner.bl{bottom:10px;left:10px;border-width:0 0 2px 2px;border-bottom-left-radius:14px}' +
      '.corner.br{bottom:10px;right:10px;border-width:0 2px 2px 0;border-bottom-right-radius:14px}' +
      '.corr-orn{display:flex;align-items:center;gap:12px;justify-content:center;color:#b8860b;margin-bottom:6px}' +
      '.corr-orn i{height:1.5px;width:96px;background:linear-gradient(90deg,transparent,#c69a3f)}' +
      '.corr-orn i:last-child{background:linear-gradient(90deg,#c69a3f,transparent)}' +
      '.corr-orn-star{width:13px;height:13px;background:#b8860b;transform:rotate(45deg);border-radius:2px;box-shadow:inset 0 0 0 2.5px #fff}' +
      '.corr-headline{color:#064e3b;font-size:37px;line-height:1.9;font-weight:700;margin-bottom:10px}' +
      '.corr-page{font-size:27px;line-height:2.15;text-align:center;padding:4px 2px 8px}' +
      '.cw{display:inline-block;padding:0 2px;border-radius:8px;background:transparent;vertical-align:middle}' +
      '.cw.bar{display:inline-block;height:15px;border-radius:999px;background:#e3e3e0;margin:7px 5px;padding:0}' +
      '.cw.correct{color:#15803d;background:rgba(21,128,61,.09)}' +
      '.cw.wrong,.cw.missing{color:#b91c1c;background:rgba(185,28,28,.09);text-decoration:underline wavy}' +
      '.cw.harakat{color:#b45309;background:rgba(217,119,6,.15);text-decoration:underline dotted}' +
      '.cw.current{outline:2px solid #0a6b4a;background:rgba(10,107,74,.12)}' +
      '.cw.skipped{color:#6b7280}.cw.passed{color:#b45309;background:rgba(180,83,9,.12)}' +
      '.cw.hidden-word{color:#c62828;font-weight:bold}' +
      '.verse-num{font-size:20px;color:#8a5a1d}' +
      '.corr-gate{background:#fdf2f2;border:2px solid #e5a3a3;border-radius:20px;' +
      'padding:13px 15px;text-align:center;font-size:18px;line-height:1.9;margin-top:8px}' +
      '.gate-word{font-size:31px;font-weight:bold;color:#b91c1c}' +
      '.corr-gate button{font-size:17px;padding:8px 22px;margin:4px;border-radius:999px;' +
      'background:#fff;border:1px solid #e5a3a3;color:#7f1d1d;font-weight:bold}' +
      '#corrNext{color:#b45309;font-weight:bold;margin:4px 0 0}' +
      '.corr-mic-row{display:flex;align-items:center;justify-content:center;gap:20px;margin-top:16px}' +
      '.corr-waves{display:flex;align-items:center;gap:3.5px}' +
      '.corr-waves i{width:3.5px;border-radius:99px;background:#9fc9b8}' +
      '.listening .corr-waves i{background:#0a6b4a;animation:corrWave .9s ease-in-out infinite}' +
      '.listening .corr-waves i:nth-child(2n){animation-delay:.15s}' +
      '.listening .corr-waves i:nth-child(3n){animation-delay:.3s}' +
      '@keyframes corrWave{0%,100%{transform:scaleY(.55)}50%{transform:scaleY(1.25)}}' +
      '#corrMic{flex:none;width:104px;height:104px;border-radius:50%;border:0;padding:26px;' +
      'background:radial-gradient(circle at 50% 38%,#0d7a56,#064e3b 72%);' +
      'box-shadow:0 0 0 12px rgba(10,107,74,.13),0 0 0 24px rgba(10,107,74,.06),0 16px 32px rgba(6,78,59,.4)}' +
      '#corrMic svg{width:100%;height:100%}' +
      '#corrMic.live{animation:corrPulse 1.2s ease-in-out infinite}' +
      '@keyframes corrPulse{0%,100%{transform:scale(1)}50%{transform:scale(1.05)}}' +
      '#corrStatus{font-size:19px;font-weight:700;color:#064e3b;margin:16px 0 0}' +
      '.corr-timer{font-size:16.5px;color:#8a8a84;margin:2px 0 0;direction:ltr;font-variant-numeric:tabular-nums}' +
      /* الإحصاءات */
      '.corr-stats-card{background:#fff;border:1px solid #eee3c8;border-radius:24px;' +
      'padding:16px 8px;box-shadow:0 10px 26px rgba(101,66,18,.11)}' +
      '.corr-stats{display:grid;grid-template-columns:repeat(4,1fr)}' +
      '.corr-stats .stat{text-align:center;padding:2px 4px}' +
      '.corr-stats .stat + .stat{border-inline-start:1px solid #eee3c8}' +
      '.corr-stats .stat b{display:block;font-size:29px;line-height:1.25;font-weight:800}' +
      '.corr-stats .stat span{font-size:15px;color:#5d5d57}' +
      '.corr-stats .ok b{color:#1a9e4b}.corr-stats .bad b{color:#e05252}' +
      '.corr-stats .miss b{color:#c49002}' +
      '.acc-ring{width:66px;height:66px;margin:0 auto 2px;border-radius:50%;display:grid;place-items:center;' +
      'background:conic-gradient(#0a6b4a calc(var(--acc,100)*1%),#e3efe8 0)}' +
      '.acc-ring b{width:54px;height:54px;border-radius:50%;background:#fff;display:grid;place-items:center;' +
      'font-size:18px !important;color:#064e3b}' +
      /* الأخطاء */
      '.corr-errors-title{font-size:24px;color:#064e3b;margin:4px 2px 12px;font-weight:800}' +
      '.corr-empty{text-align:center;color:#7d6440;margin:6px 0;line-height:1.9}' +
      '.err-card{display:flex;align-items:center;gap:14px;text-align:right;background:#fff;' +
      'border:1px solid #eee3c8;border-radius:20px;padding:15px 16px;margin:0 0 12px;' +
      'box-shadow:0 8px 22px rgba(101,66,18,.10)}' +
      '.err-icon{flex:none;width:52px;height:52px;border-radius:16px;display:grid;place-items:center;' +
      'font-size:25px;font-weight:bold}' +
      '.err-body{flex:1;min-width:0}' +
      '.err-top{display:flex;align-items:center;gap:8px;flex-wrap:wrap}' +
      '.err-top b{color:#1c2b24;font-size:19px}' +
      '.verse-tag{background:#eef6f1;color:#064e3b;border-radius:999px;padding:0 10px;font-size:12.5px;font-weight:bold}' +
      '.err-explain{margin:2px 0;color:#7a7a72;font-size:15.5px;line-height:1.7}' +
      '.err-word{font-size:21px;line-height:1.7;color:#064e3b}' +
      '.err-ayah{font-size:20px;line-height:1.95;color:#064e3b;background:#f2f8f4;border-radius:12px;padding:6px 10px;margin:4px 0}' +
      '.err-ayah small{font-size:12.5px;color:#7d6440}' +
      '.err-spoken{font-size:15px;color:#c62828}' +
      '.err-fix{margin:2px 0;color:#15803d;font-weight:bold;font-size:15px;line-height:1.75}' +
      '.err-play{flex:none;width:52px;height:52px;border-radius:50%;border:0;color:#fff;font-size:19px;' +
      'background:radial-gradient(circle at 50% 38%,#0d7a56,#064e3b 75%);' +
      'box-shadow:0 8px 18px rgba(6,78,59,.35);padding:0 0 0 3px}' +
      /* منتقي المقطع والأحكام بنفس الهوية */
      '.corr-card{background:#fff;border:1px solid #eee3c8;border-radius:22px;' +
      'padding:16px;box-shadow:0 8px 24px rgba(101,66,18,.11)}' +
      '.corr-presets{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px}' +
      '.corr-presets button{border-radius:999px;background:#fdfbf4;border:1px solid #e7ddc4;color:#064e3b;font-weight:bold}' +
      '.corr-presets button.on{background:linear-gradient(160deg,#0a6b4a,#064e3b);color:#fff;border-color:#064e3b}' +
      '.corr-controls{display:grid;grid-template-columns:1fr 64px 64px auto;gap:8px;align-items:end}' +
      '.corr-controls select{width:100%;min-width:0;background:#fdfbf4;border:1px solid #e7ddc4;border-radius:14px}' +
      '.corr-controls label{display:flex;flex-direction:column;gap:3px;font-size:13px;color:#7d6440;text-align:center}' +
      '.corr-controls input{width:100%;text-align:center;background:#fdfbf4;border:1px solid #e7ddc4;border-radius:14px;padding:10px 4px}' +
      '.corr-apply{background:linear-gradient(160deg,#0a6b4a,#064e3b);color:#fff;font-weight:bold;border-radius:14px;padding:10px 16px}' +
      '.corr-toggle{width:100%;margin-top:8px;background:transparent;color:#064e3b;font-size:14px;min-height:36px;border:0}' +
      '.corr-sec-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px}' +
      '.corr-sec-head h3{margin:0;font-size:20px;color:#064e3b}' +
      '.corr-count{background:#eef6f1;color:#064e3b;border:1px solid #cfe3d8;border-radius:999px;' +
      'padding:2px 12px;font-size:13px;font-weight:bold;white-space:nowrap}' +
      '.rule-group{margin:12px 0 4px}' +
      '.rule-group-head{display:flex;align-items:center;gap:9px;margin-bottom:7px}' +
      '.rule-group-head b{flex:1;font-size:17px;color:#064e3b;text-align:right}' +
      '.rule-group-icon{flex:none;width:36px;height:36px;border-radius:50%;display:grid;place-items:center;' +
      'background:linear-gradient(160deg,#0a6b4a,#064e3b);color:#f3d98b;font-weight:bold;font-size:17px}' +
      '.rule-chips{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:4px}' +
      '.rchip{display:inline-flex;align-items:center;gap:6px;background:#f4f8f5;border:1px solid #d8e8de;' +
      'border-radius:999px;padding:3px 11px;font-size:13.5px;color:#23473a}' +
      '.rchip i{width:10px;height:10px;border-radius:50%;flex:none}' +
      '.ritem{padding:8px 2px;border-bottom:1px solid #eef0e6;text-align:right;line-height:1.85}' +
      '.ritem:last-child{border-bottom:0}' +
      '.rdot{display:inline-block;width:12px;height:12px;border-radius:50%;margin-inline-end:7px}' +
      '.amount{background:#eef6f1;color:#064e3b;border-radius:999px;padding:0 10px;font-size:13px;font-weight:bold}' +
      '.corr-note{color:#7d6440;font-size:13.5px;line-height:1.85;margin:10px 0 0}' +
      '.corr-details summary{cursor:pointer;font-weight:bold;color:#064e3b}' +
      '.corr-heard p{margin:8px 0 0;font-size:19px;line-height:1.9;text-align:right}' +
      '.corr-details textarea{width:100%;border:1px solid #e7ddc4;border-radius:14px;' +
      'background:#fdfbf4;padding:12px;font:inherit;margin:10px 0}' +

      '.err-card{flex-wrap:wrap}' +
      '.err-audio{flex:1 1 100%;background:#f2f8f4;border:1px solid #d8e8de;border-radius:14px;padding:8px 10px;margin-top:4px}' +
      '.err-audio-label{display:block;font-size:13px;font-weight:bold;color:#064e3b;margin-bottom:5px}' +
      '.err-play-btn{width:100%;min-height:44px;border:0;border-radius:999px;background:linear-gradient(160deg,#0a6b4a,#064e3b);color:#fff;font-weight:bold;font-size:15px}' +'.err-progress{height:5px;background:#dcebe2;border-radius:99px;margin-top:7px;overflow:hidden}' +'.err-progress i{display:block;height:100%;width:0;background:#0a6b4a;border-radius:99px;transition:width .3s}' +'.err-card{text-align:right}' +'.err-explain,.err-fix,.err-word{text-align:right}' +
      /* تصغير شاشة التصحيح */
      '.corr-hero h2{font-size:25px}' +
      '.corr-sura-pick{font-size:19px}' +
      '.corr-range{font-size:14px}' +
      '.corr-mushaf{width:112px}' +
      '.corr-mode button{font-size:16px;padding:10px 6px}' +
      '.corr-main-card{border-radius:22px;padding:15px 14px 14px}' +
      '.corr-headline{font-size:30px;margin-bottom:6px}' +
      '.corr-page{font-size:23px;line-height:2}' +
      '.cw.bar{height:12px}' +
      '.corr-gate{font-size:15.5px;padding:11px 12px}' +
      '.gate-word{font-size:25px}' +
      '#corrMic{width:84px;height:84px;padding:21px}' +
      '#corrStatus{font-size:16.5px;margin-top:12px}' +
      '.corr-stats-card{padding:12px 6px;border-radius:20px}' +
      '.corr-stats .stat b{font-size:23px}' +
      '.corr-stats .stat span{font-size:13px}' +
      '.acc-ring{width:54px;height:54px}' +
      '.acc-ring b{width:44px;height:44px;font-size:15px !important}' +
      '.corr-errors-title{font-size:20px}' +
      '.err-card{gap:10px;padding:12px 13px;border-radius:17px}' +
      '.err-icon{width:42px;height:42px;border-radius:13px;font-size:20px}' +
      '.err-top b{font-size:16.5px}' +
      '.err-explain{font-size:14px}' +
      '.err-word{font-size:18px}' +
      '.err-fix{font-size:14px}' +
      '.corr-sec-head h3{font-size:17px}' +
      '.rule-group-head b{font-size:15px}' +
      '.rule-group-icon{width:30px;height:30px;font-size:14px}' +
      '.corr-attrib{text-align:center;color:#7d6440;font-size:12px;line-height:1.8;margin:0}' +
      '</style>';
  };
})();
