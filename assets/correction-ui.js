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
    if (tasmee) { // قائمة الأحكام تذكر الكلمات، فتُخفى أثناء التسميع
      box.innerHTML = '<p><small>أحكام التجويد مخفية أثناء التسميع حتى لا تكشف النص. ' +
        'أظهر النص لمراجعتها.</small></p>';
      return;
    }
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
      if (passed[i]) st = 'passed';
      var cur = (blocked === i) || (res && i === res.position && !res.finished && blocked < 0)
        ? ' current' : '';
      var rc = ruleColorAt(i);
      // في التسميع: ما لم يُقرأ بعد يبقى مخفيًا، والصحيح يظهر تدريجيًا،
      // وموضع الخطأ علامة حمراء بلا كشف الكلمة في الصفحة نفسها
      // كلمة حكم عليها المحرك (خطأ/حركات) تظهر لتُصحَّح؛ ما لم يُقرأ يبقى مخفيًا
      var hidden = tasmee && st !== 'correct' && st !== 'passed' && st !== 'skipped' &&
        !(engineMode && (st === 'wrong' || st === 'harakat'));
      var shown = hidden
        ? (blocked === i ? '؟' : '•'.repeat(Math.min(6, Math.max(3, item.word.length - 2))))
        : item.word;
      html += '<span class="cw ' + st + cur + (hidden ? ' hidden-word' : '') + '"' +
        (!hidden && rc ? ' style="border-bottom:3px solid ' + rc + '"' : '') + '>' + shown + '</span> ';
    });
    if (last) html += ' <span class="verse-num">۝' + last + '</span>';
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
      'قلها صحيحة لتكمل، أو اضغط «تكملة» لتجاوزها وتُحسب عليك.';
    el('corrGateBox').style.display = 'block';
    el('corrStatus').textContent = 'في انتظار الكلمة المطلوبة…';
  }
  function hideGate() {
    if (el('corrGateBox')) el('corrGateBox').style.display = 'none';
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
    if (text && window.TajweedCore && !tasmee) {
      var tj = TajweedCore.checkSpoken(expected, text,
        { ended: !listening, position: res.position });
      el('corrTajweed').innerHTML = tj.alerts.length
        ? '<b>نتيجة التجويد: ' + tj.alerts.length + ' تنبيه محتمل</b><br>' +
          tj.alerts.map(function (a) { return '• ' + a.text; }).join('<br>')
        : '<b>نتيجة التجويد:</b> لا تنبيهات ظاهرة في النص المتعرف. ' +
          'الغنة والمدود والقلقلة لا تُقاس من النص وحده، فراجع قائمة الأحكام.';
    } else if (el('corrTajweed')) el('corrTajweed').innerHTML = tasmee && text
      ? '<small>تنبيهات التجويد تظهر عند إظهار النص، حتى لا تكشف الكلمات أثناء التسميع.</small>' : '';
    var passedCount = Object.keys(passed).length;
    var correct = Math.max(0, res.correct - passedCount);
    var done = correct + res.wrong + res.missing + passedCount;
    var acc = done ? Math.round(100 * correct / done) : 100;
    el('corrResult').textContent = text || passedCount
      ? 'النتيجة: صح ' + correct + ' · خطأ ' + res.wrong +
        ' · ناقص ' + res.missing + ' · تجاوزتها ' + passedCount + ' · الدقة ' + acc + '٪'
      : '';
    if (res.finished && blocked < 0)
      el('corrStatus').textContent = 'أتممت المقطع. الدقة ' + acc + '٪';
  }
  // segment: نص جديد من التعرف؛ isFinal=false للنتيجة الجزئية أثناء الكلام
  function evaluate(segment, isFinal) {
    if (segment && segment.trim()) heardAny = true;
    if (isFinal) pendingFinal = (pendingFinal + ' ' + segment).trim();
    var tail = isFinal ? pendingFinal : (pendingFinal + ' ' + segment).trim();
    el('corrHeard').textContent = (accepted + ' ' + tail).trim() || '— لم يصل نص بعد —';
    if (tasmee && blocked >= 0) {
      if (!isFinal) { display(CorrectionCore.align(expected, accepted), accepted); return; }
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
  window.correctionToggleText = function () {
    tasmee = !tasmee;
    el('corrToggle').textContent = tasmee ? 'إظهار النص' : 'إخفاء النص (تسميع)';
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
    if (engineMode) { stopEngine(); setLive(false); } // جلسة جديدة تحتاج بدءًا جديدًا
    accepted = ''; pendingFinal = ''; blocked = -1; passed = {}; attempts = 0;
    heardAny = false;
    el('corrHeard').textContent = '— لم يصل نص بعد —'; el('corrResult').textContent = '';
    if (el('corrNext')) el('corrNext').textContent = '';
    if (el('corrTajweed')) el('corrTajweed').innerHTML = '';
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
    var sura = parseInt(el('corrSura').value, 10) || 1;
    var from = parseInt(el('corrFrom').value, 10) || 1;
    var to = parseInt(el('corrTo').value, 10) || from;
    curSura = sura; curFrom = from; curTo = to;
    expected = buildExpected(sura, from, to);
    if (expected.length) { // حدود فعلية بعد قصّ buildExpected لنهاية السورة/١٠ آيات
      curFrom = expected[0].verse; curTo = expected[expected.length - 1].verse;
    }
    rules = window.TajweedCore ? TajweedCore.analyze(expected) : [];
    resetAll();
    renderRules();
  };
  window.correctionManual = function () {
    if (engineMode) { stopEngine(); setLive(false); }
    evaluate(el('corrManual').value, true);
    el('corrManual').value = '';
  };
  window.correctionReset = resetAll;
  function setLive(on) {
    listening = on;
    var b = el('corrMic'); if (b) b.classList.toggle('live', on);
  }
  var REASONS = { VOWEL: 'حركة قصيرة خاطئة', MADD: 'مدّ ناقص أو مقصّر',
    GHUNNAH: 'غنة ناقصة', QALQALAH: 'قلقلة ناقصة عند الوقف' };
  // نتائج محرك التسميع من جسر أندرويد: {ayahs:[{ayah,complete,words:[{text,
  // spoken,status:PENDING|CURRENT|CORRECT|HARAKAT|WRONG,reason,excluded}]}]}
  function displayEngine(payload, complete) {
    var flat = [];
    (payload.ayahs || []).forEach(function (a) {
      (a.words || []).forEach(function (w) { flat.push({ ayah: a.ayah, w: w }); });
    });
    if (flat.length !== expected.length) { // اختلاف تقسيم الكلمات: لا تخمين
      stopEngine();
      el('corrStatus').textContent = 'اختلف تقسيم كلمات هذا المقطع عن جدول المحرك، ' +
        'فانتقلنا للتعرف الاحتياطي. اضغط الميكروفون للمتابعة.';
      setLive(false);
      return;
    }
    var states = [], correct = 0, wrong = 0, harakat = 0, position = flat.length;
    var heard = [], notes = [];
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
    if (el('corrTajweed')) el('corrTajweed').innerHTML = notes.length
      ? '<b>مواضع تحتاج تصحيحًا (' + notes.length + '):</b><br>' +
        notes.map(function (n) { return '• ' + n; }).join('<br>') +
        '<br><small>أعد قراءة الموضع صحيحًا أو أكمل؛ المحرك يتابعك ولا يعدّ التكرار خطأ.</small>'
      : (engineHeard ? '<b>لا أخطاء ظاهرة حتى الآن.</b>' : '');
    var done = correct + wrong + harakat;
    var acc = done ? Math.round(100 * correct / done) : 100;
    el('corrResult').textContent = done
      ? 'النتيجة: صح ' + correct + ' · خطأ ' + wrong + ' · حركات ' + harakat +
        ' · الدقة ' + acc + '٪'
      : '';
    el('corrStatus').textContent = complete
      ? 'أتممت المقطع. الدقة ' + acc + '٪'
      : (listening ? 'محرك التسميع يستمع… اقرأ من حفظك.'
        : 'توقف الاستماع. النتيجة أعلاه، واضغط الميكروفون للمتابعة.');
    if (complete) { setLive(false); engineMode = false; }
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
    setLive(false);
    el('corrStatus').textContent = heardAny
      ? 'توقف الاستماع. النتيجة أعلاه، واضغط الميكروفون للمتابعة.'
      : message;
  };
  // يستدعيها جسر أندرويد (Main.java) بنتائج SpeechRecognizer
  window.correctionNativeResult = function (text, isFinal) {
    if (!el('corrPage')) return;
    evaluate(text, !!isFinal);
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
    if (engineMode) stopEngine();
    if (window.Device && Device.stopCorrection) { try { Device.stopCorrection(); } catch (e) {} }
    if (rec && listening) { try { rec.stop(); } catch (e) {} }
    listening = false;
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
  window.correctionOpen = function () {
    view(7, window.correctionView());
    window.correctionSelect('fatiha');
  };
  window.correctionMic = function () {
    if (window.Device && (Device.startCorrection || Device.startTasmee)) {
      if (listening) {
        // إيقاف المحرك يبقي engineMode لقبول حكمه النهائي على آخر مقطع صوتي
        if (engineMode && Device.stopTasmee) { try { Device.stopTasmee(); } catch (e) {} }
        else if (Device.stopCorrection) Device.stopCorrection();
        setLive(false);
        el('corrStatus').textContent = 'توقف الاستماع. اضغط الميكروفون للمتابعة.'; return;
      }
      if (lastRes && lastRes.finished) resetAll(); // مقطع مكتمل: بدء جديد من أوله
      setLive(true);
      if (tryStartEngine()) {
        el('corrStatus').textContent =
          'جارٍ تجهيز محرك التسميع (نموذج محلي دون اتصال)… انتظر «ابدأ القراءة»';
        return;
      }
      if (!Device.startCorrection) {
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
    if (listening) { rec.stop(); return; }
    rec = new SR(); rec.lang = 'ar-SA'; rec.continuous = true; rec.interimResults = true;
    rec.onresult = function (e) {
      for (var i = e.resultIndex; i < e.results.length; i++) {
        evaluate(e.results[i][0].transcript, e.results[i].isFinal);
      }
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
      '<p><small>التسميع الصوتي بمحرك محلي دون اتصال إن توفر في التطبيق، ' +
      'وإلا بتعرف الجهاز. Tasmee model by Golden Quran ' +
      '(github.com/Golden-Quran/tasmee-engine), CC BY-SA 4.0.</small></p>' +
      '<div class="row"><button id="selFatiha" class="on" onclick="correctionSelect(\'fatiha\')">سورة الفاتحة</button>' +
      '<button id="selBaqara" onclick="correctionSelect(\'baqara\')">بداية البقرة (١–٥)</button></div>' +
      '<div class="row corr-controls"><select id="corrSura" aria-label="السورة">' + suraOpts + '</select>' +
      '<label>من آية <input id="corrFrom" type="number" min="1" value="1" style="width:72px"></label>' +
      '<label>إلى <input id="corrTo" type="number" min="1" value="7" style="width:72px"></label>' +
      '<button onclick="correctionApply()">تطبيق</button></div>' +
      '<p><small>أي سورة وآيات، بحد أقصى ١٠ آيات في المرة.</small></p>' +
      '<div class="row center"><button id="corrToggle" onclick="correctionToggleText()">' +
      (tasmee ? 'إظهار النص' : 'إخفاء النص (تسميع)') + '</button></div>' +
      '<p><small>وضع التسميع: النص مخفي وتقرأ من حفظك، والكلمات الصحيحة تظهر تباعًا. ' +
      'عند الخطأ أو نسيان كلمة يتوقف التقدم حتى تقولها صحيحة أو تضغط «تكملة».</small></p>' +
      '<section id="corrPage" class="verse center"></section>' +
      '<section id="corrGateBox" class="corr-gate" style="display:none">' +
      '<p id="corrGate"></p><div class="row center">' +
      '<button onclick="correctionRetryWord()">إعادة الكلمة</button>' +
      '<button onclick="correctionPass()">تكملة</button></div></section>' +
      '<p id="corrNext" class="center"></p>' +
      '<div class="center"><button id="corrMic" onclick="correctionMic()" aria-label="الميكروفون">🎙</button></div>' +
      '<p id="corrStatus" class="center">اضغط الميكروفون وابدأ القراءة</p>' +
      '<section class="corr-heard"><b>النص كما وصله التعرف الصوتي:</b>' +
      '<p id="corrHeard">— لم يصل نص بعد —</p></section>' +
      '<p id="corrResult" class="center"></p>' +
      '<section id="corrTajweed"></section>' +
      '<details><summary>تجربة يدوية بدون ميكروفون</summary>' +
      '<textarea id="corrManual" rows="3" placeholder="اكتب أو الصق ما قرأته هنا"></textarea>' +
      '<div class="row"><button onclick="correctionManual()">تصحيح النص</button>' +
      '<button onclick="correctionReset()">إعادة</button></div></details>' +
      '<section id="corrRules"></section></div>' +
      '<style>.corrwrap{margin-top:8px;padding-bottom:calc(env(safe-area-inset-bottom,0px) + 48px)}' +
      '.corr-controls{flex-wrap:wrap;gap:8px}.corr-controls select{flex:1 1 100%;min-width:0}' +
      '.corr-controls label{display:flex;align-items:center;gap:6px;flex:none}' +
      '#corrPage{font-size:26px;line-height:2.15;text-align:justify;text-align-last:center;padding:18px 16px}' +
      '.cw{display:inline;padding:0 2px;border-radius:6px;background:transparent}' +
      '.cw.correct{color:#15803d;background:rgba(21,128,61,.08)}' +
      '.cw.wrong,.cw.missing{color:#b91c1c;background:rgba(185,28,28,.08);text-decoration:underline wavy}' +
      '.cw.harakat{color:#b45309;background:rgba(217,119,6,.14);text-decoration:underline dotted}' +
      '.cw.current{outline:2px solid #d4af37;background:rgba(212,175,55,.16)}' +
      '.cw.skipped{color:#6b7280;background:transparent}' +
      '.cw.passed{color:#b45309;background:rgba(180,83,9,.12)}' +
      '.cw.hidden-word{color:#b8a888;letter-spacing:1px}' +
      '.corr-gate{background:#fdf2f2;border:2px solid #e5a3a3;border-radius:14px;' +
      'padding:12px 16px;margin:10px 0;text-align:center;font-size:19px;line-height:1.9}' +
      '.gate-word{font-size:30px;font-weight:bold;color:#b91c1c}' +
      '.corr-gate button{font-size:18px;padding:8px 22px;margin:4px}' +
      '.verse-num{font-size:20px;color:#8a5a1d}' +
      '#corrMic{width:84px;height:84px;border-radius:50%;font-size:34px}' +
      '#corrMic.live{background:#b91c1c;color:#fff}' +
      '.rchip{display:inline-block;background:#f6ecd2;border-radius:999px;padding:2px 10px;margin:2px}' +
      '.ritem{padding:6px 0;border-bottom:1px solid #eee;text-align:right}' +
      '.rdot{display:inline-block;width:12px;height:12px;border-radius:50%;margin-left:6px}' +
      '#corrNext{color:#b45309;font-weight:bold}' +
      '.corr-heard{background:#fffdf4;border:1px solid #e3d3a8;border-radius:12px;' +
      'padding:10px 14px;margin:10px 0;text-align:right}' +
      '.corr-heard p{margin:6px 0 0;font-size:19px;line-height:1.9}</style>';
  };
})();
