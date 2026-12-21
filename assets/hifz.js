/* خطة الحفظ والمراجعة الذكية
   تعمل بالكامل على الجهاز دون إنترنت أو مفتاح API.
   تتكيف مواعيد المراجعة مع تقييم المستخدم لكل مقطع (تكرار متباعد). */
const HIFZ_KEY='hifzPlanV1';
const hifzToday=()=>new Date().toISOString().slice(0,10);
const hifzAddDays=(date,days)=>{let d=new Date(date+'T12:00:00');d.setDate(d.getDate()+days);return d.toISOString().slice(0,10)};
function hifzState(){return get(HIFZ_KEY,null)}
function hifzSave(s){set(HIFZ_KEY,s)}
/* grade: 0=صعب، 1=جيد، 2=ممتاز. ترجع الفاصل التالي بالأيام. */
function hifzNextInterval(item,grade){
  if(grade===0)return 1;
  let base=item&&item.interval?item.interval:1;
  if(grade===1)return Math.min(60,Math.max(3,Math.round(base*2.2)));
  return Math.min(90,Math.max(7,Math.round(base*3.2)));
}
function hifzStart(){
  let n=+$('hifzSura').value,start=Math.max(1,+$('hifzStart').value||1),perDay=+$('hifzPerDay').value;
  start=Math.min(start,Q[n-1].verses.length);
  hifzSave({n,start,perDay,cursor:start,created:hifzToday(),items:{},done:0});
  toast('بدأت خطة الحفظ');hifzPlan();
}
function hifzReset(){if(confirm('حذف خطة الحفظ وكل تقدمها؟')){L.removeItem(HIFZ_KEY);hifzPlan()}}
function hifzSegment(s){
  if(s.cursor>Q[s.n-1].verses.length)return null;
  return {from:s.cursor,to:Math.min(Q[s.n-1].verses.length,s.cursor+s.perDay-1)};
}
function hifzDue(s){
  let today=hifzToday();
  return Object.entries(s.items).filter(([,it])=>it.due<=today)
    .sort((a,b)=>a[1].due.localeCompare(b[1].due));
}
function hifzGrade(key,grade){
  let s=hifzState();if(!s)return;
  let it=s.items[key]||{interval:0,reps:0,lapses:0};
  it.interval=hifzNextInterval(it,grade);
  it.due=hifzAddDays(hifzToday(),it.interval);
  it.reps=(it.reps||0)+1;
  if(grade===0)it.lapses=(it.lapses||0)+1;
  it.lastGrade=grade;s.items[key]=it;
  /* تكيف كمية الحفظ الجديد مع الأداء */
  if(grade===0&&s.perDay>3)s.perDay-=1;
  if(grade===2&&s.perDay<10)s.perDay+=1;
  hifzSave(s);toast('المراجعة القادمة بعد '+ar(it.interval)+' يوم');hifzPlan();
}
function hifzFinishNew(){
  let s=hifzState(),seg=hifzSegment(s);if(!seg)return;
  let key=s.n+':'+seg.from+'-'+seg.to;
  if(!s.items[key]){s.items[key]={interval:1,due:hifzAddDays(hifzToday(),1),reps:0,lapses:0};s.done=(s.done||0)+(seg.to-seg.from+1)}
  s.cursor=seg.to+1;hifzSave(s);toast('أحسنت، أُضيف المقطع إلى المراجعة غدًا');hifzPlan();
}
function hifzCard(key,it){
  let [n,range]=key.split(':'),[from,to]=range.split('-').map(Number);
  return `<section><small>مراجعة مستحقة · ${Q[n-1].name}</small>
  <h3>الآيات ${ar(from)} إلى ${ar(to)}</h3>
  <div class="verse">${Q[n-1].verses[from-1].text}</div>
  <div class="row"><button onclick="read(${n},${from})">افتح في المصحف</button></div>
  <p>كيف كانت مراجعتك؟</p>
  <div class="row">
    <button onclick="hifzGrade('${key}',0)">صعب</button>
    <button onclick="hifzGrade('${key}',1)">جيد</button>
    <button class="primary" onclick="hifzGrade('${key}',2)">ممتاز</button>
  </div></section>`;
}
function hifzPlan(){
  let s=hifzState();
  if(!s){
    let [lastN,lastA]=get('last',[67,1]);
    view(14,`<h2>خطة الحفظ والمراجعة الذكية</h2>
    <section class="hero"><small>تتكيف معك على جهازك</small><h2>احفظ قليلًا، وراجع في الوقت المناسب</h2>
    <p style="color:#f5d696">نقسم الحفظ إلى مقاطع صغيرة، ونباعد المراجعة كلما ثبت المقطع، ونقرّبها إذا كان صعبًا. دون إنترنت ودون تكلفة.</p></section>
    <section><label>السورة<select id="hifzSura">${Q.map(x=>`<option value="${x.id}" ${x.id===lastN?'selected':''}>${x.name}</option>`).join('')}</select></label>
    <label>ابدأ من آية<input id="hifzStart" type="number" min="1" value="${lastA}"></label>
    <label>آيات جديدة كل يوم<select id="hifzPerDay">${[3,5,7,10].map(d=>`<option value="${d}" ${d===5?'selected':''}>${ar(d)} آيات</option>`).join('')}</select></label>
    <button class="primary" style="width:100%" onclick="hifzStart()">ابدأ الخطة</button></section>`);
    return;
  }
  let total=Q[s.n-1].verses.length,seg=hifzSegment(s),due=hifzDue(s);
  let pct=Math.round(Math.min(total,s.done||0)/total*100);
  view(14,`<h2>خطة الحفظ والمراجعة الذكية</h2>
  <section class="hero"><small>سورة ${Q[s.n-1].name}</small><h2>${ar(pct)}٪ من السورة</h2>
  <progress style="width:100%" max="100" value="${pct}"></progress>
  <p style="color:#f5d696">حفظت ${ar(s.done||0)} من ${ar(total)} آية · ${ar(s.perDay)} آيات جديدة في اليوم (تتعدل حسب تقييمك)</p></section>
  <h3>مراجعة اليوم ${due.length?'('+ar(due.length)+')':''}</h3>
  ${due.length?due.map(([k,it])=>hifzCard(k,it)).join(''):'<section>لا مراجعة مستحقة اليوم. أحسنت 🌿</section>'}
  <h3>الحفظ الجديد</h3>
  ${seg?`<section><h3>الآيات ${ar(seg.from)} إلى ${ar(seg.to)}</h3>
    ${Q[s.n-1].verses.slice(seg.from-1,seg.to).map(v=>`<div class="verse">${v.text} <small>﴿${ar(v.id)}﴾</small></div>`).join('')}
    <div class="row"><button onclick="read(${s.n},${seg.from})">افتح في المصحف</button>
    <button onclick="correctionOpen()">سمّع وصحّح</button>
    <button class="primary" onclick="hifzFinishNew()">أتممت الحفظ ✓</button></div></section>`
    :'<section>أتممت حفظ السورة في هذه الخطة 🎉 واصل المراجعة المستحقة أعلاه.</section>'}
  <button class="line" onclick="hifzReset()">إعادة ضبط الخطة</button>`);
}
