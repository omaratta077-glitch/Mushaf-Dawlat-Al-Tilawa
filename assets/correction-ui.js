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

  function el(id) { return document.getElementById(id); }
  function buildExpected(key) {
    var p = PASSAGES[key], out = [];
    for (var a = p.from; a <= p.to; a++) {
      var text = (typeof Q !== 'undefined' && Q[p.sura - 1])
        ? Q[p.sura - 1].verses[a - 1].text : '';
      text.split(/\s+/).filter(Boolean).forEach(function (w) {
        out.push({ word: w, verse: a });
      });
    }
    return out;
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
      html += '<span class="cw ' + st + cur + '">' + item.word + '</span> ';
    });
    if (last) html += ' <span class="verse-num">۝' + last + '</span>';
    el('corrPage').innerHTML = html;
  }
  function applySpoken(text) {
    var res = CorrectionCore.align(expected, text);
    render(res);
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
    el('corrStatus').textContent = 'اضغط الميكروفون وابدأ القراءة';
    render(null);
  }
  window.correctionSelect = function (key) {
    expected = buildExpected(key);
    el('selFatiha').classList.toggle('on', key === 'fatiha');
    el('selBaqara').classList.toggle('on', key === 'baqara');
    resetAll();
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
    return '<h2>تصحيح التلاوة</h2>' +
      '<p><small>نموذج أولي لتصحيح الكلمات فقط، وليس أحكام التجويد.</small></p>' +
      '<div class="row"><button id="selFatiha" class="on" onclick="correctionSelect(\'fatiha\')">سورة الفاتحة</button>' +
      '<button id="selBaqara" onclick="correctionSelect(\'baqara\')">بداية البقرة (١–٥)</button></div>' +
      '<section id="corrPage" class="verse center"></section>' +
      '<div class="center"><button id="corrMic" onclick="correctionMic()" aria-label="الميكروفون">🎙</button></div>' +
      '<p id="corrStatus" class="center">اضغط الميكروفون وابدأ القراءة</p>' +
      '<p id="corrHeard" class="center"></p><p id="corrResult" class="center"></p>' +
      '<details><summary>تجربة يدوية بدون ميكروفون</summary>' +
      '<textarea id="corrManual" rows="3" placeholder="اكتب أو الصق ما قرأته هنا"></textarea>' +
      '<div class="row"><button onclick="correctionManual()">تصحيح النص</button>' +
      '<button onclick="correctionReset()">إعادة</button></div></details>' +
      '<style>.cw{padding:0 3px;border-radius:8px}.cw.correct{color:#15803d;background:#dcfce7}' +
      '.cw.wrong,.cw.missing{color:#b91c1c;background:#fee2e2;text-decoration:underline wavy}' +
      '.cw.current{outline:2px solid #d4af37;background:#fef3c7}' +
      '.cw.skipped{color:#6b7280;background:#f3f4f6}' +
      '#corrMic{width:84px;height:84px;border-radius:50%;font-size:34px}' +
      '#corrMic.live{background:#b91c1c;color:#fff}</style>';
  };
})();
