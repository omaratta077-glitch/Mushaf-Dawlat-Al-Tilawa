// واجهة تصحيح التلاوة — مدمجة في المصحف (موافقة عمر 2026-12-19)، محليًا دون رفع
// تعتمد على CorrectionCore وعلى نص الآيات من بيانات التطبيق Q نفسها.
// الميكروفون: جسر أندرويد SpeechRecognizer عبر Device إن توفر، وإلا Web Speech API.
(function () {
  'use strict';
  var PASSAGES = {
    fatiha: { title: 'الفاتحة', sura: 1, from: 1, to: 7 },
    baqara: { title: 'بداية البقرة (١–٥)', sura: 2, from: 1, to: 5 }
  };
  var expected = [], rec = null, listening = false, finalText = '', heardAny = false;
  var rules = [], lastRes = null;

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
  function renderRules() {
    var box = el('corrRules'); if (!box) return;
    var counts = {};
    rules.forEach(function (r) { counts[r.name] = (counts[r.name] || 0) + 1; });
    var chips = Object.keys(counts).map(function (n) {
      return '<span class="rchip">' + n + ' ×' + counts[n] + '</span>';
    }).join(' ');
    var lastVerse = 0, items = '';
    rules.forEach(function (r) {
      if (r.verse !== lastVerse) { lastVerse = r.verse; items += '<h4>الآية ' + r.verse + '</h4>'; }
      items += '<div class="ritem"><span class="rdot" style="background:' + r.color + '"></span>' +
        '<b>' + r.name + '</b> عند «' + r.word + '»' +
        (r.detail ? ' <small>(' + r.detail + ')</small>' : '') +
        '<br><small>' + r.how + '</small></div>';
    });
    box.innerHTML = '<h3>أحكام التجويد في المقطع (' + rules.length + ')</h3>' +
      '<p>' + chips + '</p>' + items +
      '<p><small>تنبيه صادق: التعرف الصوتي نصي، فيُفحص فعليًا ما يظهر في النص ' +
      '(مخارج الحروف المتقاربة، سقوط حرف مد، ترك إدغام/إقلاب ظاهر في الرسم، الوقف في غير موضعه). ' +
      'بقية الأحكام إرشاد وتنبيه قبل القراءة، ولا تغني عن التلقي على شيخ متقن.</small></p>';
  }
  function render(res) {
    var html = '', last = 0;
    expected.forEach(function (item, i) {
      if (item.verse !== last) {
        if (last) html += ' <span class="verse-num">۝' + last + '</span> ';
        last = item.verse;
      }
      var st = res ? res.states[i] : 'pending';
      var cur = res && i === res.position && !res.finished ? ' current' : '';
      var rc = ruleColorAt(i);
      html += '<span class="cw ' + st + cur + '"' +
        (rc ? ' style="border-bottom:3px solid ' + rc + '"' : '') + '>' + item.word + '</span> ';
    });
    if (last) html += ' <span class="verse-num">۝' + last + '</span>';
    el('corrPage').innerHTML = html;
  }
  function applySpoken(text) {
    var res = CorrectionCore.align(expected, text);
    lastRes = res;
    render(res);
    // تنبيه الحكم القادم أثناء القراءة
    var upcoming = rules.filter(function (r) {
      return r.wordIndex >= res.position && r.wordIndex <= res.position + 2 &&
        r.type !== 'hamzat_wasl';
    }).slice(0, 3);
    el('corrNext').textContent = text && upcoming.length && !res.finished
      ? 'انتبه للحكم القادم: ' + upcoming.map(function (r) {
          return r.name + ' عند «' + r.word + '»'; }).join(' · ')
      : '';
    // نتيجة التجويد منفصلة عن نتيجة الكلمات
    if (text && window.TajweedCore) {
      var tj = TajweedCore.checkSpoken(expected, text,
        { ended: !listening, position: res.position });
      el('corrTajweed').innerHTML = tj.alerts.length
        ? '<b>نتيجة التجويد: ' + tj.alerts.length + ' تنبيه محتمل</b><br>' +
          tj.alerts.map(function (a) { return '• ' + a.text; }).join('<br>')
        : '<b>نتيجة التجويد:</b> لا تنبيهات ظاهرة في النص المتعرف. ' +
          'الغنة والمدود والقلقلة لا تُقاس من النص وحده، فراجع قائمة الأحكام.';
    } else if (el('corrTajweed')) el('corrTajweed').innerHTML = '';
    el('corrHeard').textContent = text ? 'سمعت: ' + text : '';
    el('corrResult').textContent = text
      ? 'النتيجة: صح ' + res.correct + ' · خطأ ' + res.wrong +
        ' · ناقص ' + res.missing + ' · الدقة ' + res.accuracy + '٪'
      : '';
    return res;
  }
  function resetAll() {
    finalText = ''; heardAny = false;
    el('corrHeard').textContent = ''; el('corrResult').textContent = '';
    if (el('corrNext')) el('corrNext').textContent = '';
    if (el('corrTajweed')) el('corrTajweed').innerHTML = '';
    el('corrStatus').textContent = 'اضغط الميكروفون وابدأ القراءة';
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
    var sura = parseInt(el('corrSura').value, 10) || 1;
    var from = parseInt(el('corrFrom').value, 10) || 1;
    var to = parseInt(el('corrTo').value, 10) || from;
    expected = buildExpected(sura, from, to);
    rules = window.TajweedCore ? TajweedCore.analyze(expected) : [];
    resetAll();
    renderRules();
  };
  window.correctionManual = function () { applySpoken(el('corrManual').value); };
  window.correctionReset = resetAll;
  function setLive(on) {
    listening = on;
    var b = el('corrMic'); if (b) b.classList.toggle('live', on);
  }
  // يستدعيها جسر أندرويد (Main.java) بنتائج SpeechRecognizer
  window.correctionNativeResult = function (text, isFinal) {
    if (!el('corrPage')) return;
    if (text && text.trim()) heardAny = true;
    if (isFinal) { finalText = (finalText + ' ' + text).trim(); applySpoken(finalText); }
    else applySpoken((finalText + ' ' + text).trim());
  };
  window.correctionNativeReady = function () {
    if (el('corrStatus')) el('corrStatus').textContent = 'ابدأ القراءة الآن';
  };
  window.correctionNativeError = function (message) {
    setLive(false);
    if (!el('corrStatus')) return;
    // خطأ بعد وصول نتائج (مهلة/إنهاء) لا يلغي نتيجة ناجحة ولا يظهر كتعذّر
    el('corrStatus').textContent = heardAny
      ? 'توقف الاستماع. النتيجة أعلاه، واضغط الميكروفون للمتابعة.'
      : message;
  };
  window.correctionNativeEnd = function () {
    setLive(false);
    if (el('corrStatus')) el('corrStatus').textContent = 'توقف الاستماع. اضغط الميكروفون للمتابعة.';
  };
  window.correctionStop = function () {
    if (window.Device && Device.stopCorrection) { try { Device.stopCorrection(); } catch (e) {} }
    if (rec && listening) { try { rec.stop(); } catch (e) {} }
    listening = false;
  };
  window.correctionOpen = function () {
    view(7, window.correctionView());
    window.correctionSelect('fatiha');
  };
  window.correctionMic = function () {
    if (window.Device && Device.startCorrection) {
      if (listening) { Device.stopCorrection(); setLive(false);
        el('corrStatus').textContent = 'توقف الاستماع. اضغط الميكروفون للمتابعة.'; return; }
      setLive(true);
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
    if (listening) { rec.stop(); return; }
    rec = new SR(); rec.lang = 'ar-SA'; rec.continuous = true; rec.interimResults = true;
    rec.onresult = function (e) {
      var interim = '';
      for (var i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) finalText += ' ' + e.results[i][0].transcript;
        else interim += e.results[i][0].transcript;
      }
      if ((finalText + interim).trim()) heardAny = true;
      applySpoken((finalText + ' ' + interim).trim());
    };
    rec.onstart = function () {
      el('corrStatus').textContent = 'ابدأ القراءة الآن';
    };
    rec.onerror = function (e) {
      el('corrStatus').textContent = heardAny
        ? 'توقف الاستماع. النتيجة أعلاه، واضغط الميكروفون للمتابعة.'
        : 'تعذّر التعرف الصوتي (' + e.error + '). تأكد من إذن الميكروفون والاتصال، أو استخدم التجربة اليدوية.';
    };
    rec.onend = function () {
      listening = false; el('corrMic').classList.remove('live');
      el('corrStatus').textContent = 'توقف الاستماع. اضغط الميكروفون للمتابعة.';
    };
    try {
      rec.start(); listening = true; el('corrMic').classList.add('live');
      el('corrStatus').textContent = 'جارٍ تجهيز الميكروفون… انتظر «ابدأ القراءة»';
    } catch (err) { el('corrStatus').textContent = 'تعذّر بدء الميكروفون.'; }
  };
  window.correctionView = function () {
    var suraOpts = (typeof Q !== 'undefined' ? Q : []).map(function (s, i) {
      return '<option value="' + (i + 1) + '">' + (i + 1) + ' - ' + s.name + '</option>';
    }).join('');
    return '<div class="corrwrap"><h2>تصحيح التلاوة والتجويد</h2>' +
      '<p><small>تصحيح كلمات + أحكام تجويد: مواضع الأحكام ملوّنة تحت الكلمات، ' +
      'وتنبيهات مما يظهر في نص التعرف. ما لا يظهر في النص إرشاد لا حكم مؤكد.</small></p>' +
      '<div class="row"><button id="selFatiha" class="on" onclick="correctionSelect(\'fatiha\')">سورة الفاتحة</button>' +
      '<button id="selBaqara" onclick="correctionSelect(\'baqara\')">بداية البقرة (١–٥)</button></div>' +
      '<div class="row corr-controls"><select id="corrSura" aria-label="السورة">' + suraOpts + '</select>' +
      '<label>من آية <input id="corrFrom" type="number" min="1" value="1" style="width:72px"></label>' +
      '<label>إلى <input id="corrTo" type="number" min="1" value="7" style="width:72px"></label>' +
      '<button onclick="correctionApply()">تطبيق</button></div>' +
      '<p><small>أي سورة وآيات، بحد أقصى ١٠ آيات في المرة.</small></p>' +
      '<section id="corrPage" class="verse center"></section>' +
      '<p id="corrNext" class="center"></p>' +
      '<div class="center"><button id="corrMic" onclick="correctionMic()" aria-label="الميكروفون">🎙</button></div>' +
      '<p id="corrStatus" class="center">اضغط الميكروفون وابدأ القراءة</p>' +
      '<p id="corrHeard" class="center"></p><p id="corrResult" class="center"></p>' +
      '<section id="corrTajweed"></section>' +
      '<details><summary>تجربة يدوية بدون ميكروفون</summary>' +
      '<textarea id="corrManual" rows="3" placeholder="اكتب أو الصق ما قرأته هنا"></textarea>' +
      '<div class="row"><button onclick="correctionManual()">تصحيح النص</button>' +
      '<button onclick="correctionReset()">إعادة</button></div></details>' +
      '<section id="corrRules"></section></div>' +
      '<style>.corrwrap{margin-top:38px;padding-bottom:130px}' +
      '.corr-controls{flex-wrap:wrap;gap:8px}.corr-controls select{flex:1 1 100%;min-width:0}' +
      '.corr-controls label{display:flex;align-items:center;gap:6px;flex:none}' +
      '#corrPage{font-size:26px;line-height:2.15;text-align:justify;text-align-last:center;padding:18px 16px}' +
      '.cw{display:inline;padding:0 2px;border-radius:6px;background:transparent}' +
      '.cw.correct{color:#15803d;background:rgba(21,128,61,.08)}' +
      '.cw.wrong,.cw.missing{color:#b91c1c;background:rgba(185,28,28,.08);text-decoration:underline wavy}' +
      '.cw.current{outline:2px solid #d4af37;background:rgba(212,175,55,.16)}' +
      '.cw.skipped{color:#6b7280;background:transparent}' +
      '.verse-num{font-size:20px;color:#8a5a1d}' +
      '#corrMic{width:84px;height:84px;border-radius:50%;font-size:34px}' +
      '#corrMic.live{background:#b91c1c;color:#fff}' +
      '.rchip{display:inline-block;background:#f6ecd2;border-radius:999px;padding:2px 10px;margin:2px}' +
      '.ritem{padding:6px 0;border-bottom:1px solid #eee;text-align:right}' +
      '.rdot{display:inline-block;width:12px;height:12px;border-radius:50%;margin-left:6px}' +
      '#corrNext{color:#b45309;font-weight:bold}</style>';
  };
})();
