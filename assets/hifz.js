/* خطة الحفظ والمراجعة الذكية
   تعمل بالكامل على الجهاز دون إنترنت أو مفتاح API.
   تتكيف مواعيد المراجعة مع تقييم المستخدم لكل مقطع (تكرار متباعد). */
const HIFZ_KEY='hifzPlanV1';
const hifzFmt=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const hifzToday=()=>hifzFmt(new Date());
const hifzAddDays=(date,days)=>{let[a,b,c]=date.split('-').map(Number);let d=new Date(a,b-1,c);d.setDate(d.getDate()+days);return hifzFmt(d)};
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
  if(s.lastNewDate===hifzToday()&&!confirm('أتممت مقطع اليوم بالفعل. إضافة مقطع إضافي اليوم؟'))return;
  s.lastNewDate=hifzToday();
  let key=s.n+':'+seg.from+'-'+seg.to;
  if(!s.items[key]){s.items[key]={interval:1,due:hifzAddDays(hifzToday(),1),reps:0,lapses:0};s.done=(s.done||0)+(seg.to-seg.from+1)}
  s.cursor=seg.to+1;hifzSave(s);toast('أحسنت، أُضيف المقطع إلى المراجعة غدًا');hifzPlan();
}

function hifzStyle(){
  if(document.getElementById('hifz-css'))return;
  let st=document.createElement('style');st.id='hifz-css';
  st.textContent=`
  .hifz{max-width:680px;margin:0 auto}
  .hifz h2{font-size:20px;margin:4px 2px 14px}
  .hifz h3{font-size:16px;margin:16px 2px 10px}
  .hifz .hero{padding:16px;border-radius:22px}
  .hifz .hero h2{margin:6px 0}
  .hifz progress{width:100%;height:14px;margin:10px 0 4px}
  .hifz .stats{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:14px}
  .hifz .stat{background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.22);border-radius:18px;padding:10px 6px;text-align:center}
  .hifz .stat b{display:block;font-size:18px;line-height:1.2}
  .hifz .stat small{color:inherit;opacity:.85}
  .hifz .field{display:block;margin:0 0 16px;font-weight:bold}
  .hifz .field select,.hifz .field input{display:block;width:100%;margin-top:7px;text-align:right}
  .hifz .card{padding:14px;border-radius:20px}
  .hifz .versebox{background:var(--tint);border:1px solid var(--line);border-radius:20px;padding:14px 16px;margin:12px 0}
  .hifz .versebox .verse{margin:0}
  .hifz .actions{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px}
  .hifz .actions button,.hifz .grades button{min-height:44px;font-weight:bold}
  .hifz .actions .wide{grid-column:1/-1}
  .hifz .grades{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:10px}
  .hifz .grade-hard{background:#f7e3dc;color:#7c2d12}
  .hifz .grade-good{background:#f6ecd2;color:#6e4a12}
  .hifz .grade-easy{background:#086258;color:#fff}
  .hifz .empty{text-align:center;padding:22px}
  .hifz .reset{width:100%;margin-top:18px}
  @media(max-width:420px){.hifz .stats{gap:7px}.hifz .stat b{font-size:18px}.hifz .actions{grid-template-columns:1fr}.hifz .grades{gap:7px}}
  `;
  document.head.appendChild(st);
}

function hifzCard(key,it){
  let [n,range]=key.split(':'),[from,to]=range.split('-').map(Number);
  return `<section class="card"><small>مراجعة مستحقة · ${Q[n-1].name}</small>
  <h3>الآيات ${ar(from)} إلى ${ar(to)}</h3>
  <div class="versebox">${Q[n-1].verses.slice(from-1,to).map(v=>`<div class="verse">${v.text} <small>﴿${ar(v.id)}﴾</small></div>`).join('')}</div>
  <div class="actions"><button class="wide" onclick="read(${n},${from})">افتح في المصحف</button></div>
  <p>كيف كانت مراجعتك؟</p>
  <div class="grades">
    <button class="grade-hard" onclick="hifzGrade('${key}',0)">صعب</button>
    <button class="grade-good" onclick="hifzGrade('${key}',1)">جيد</button>
    <button class="grade-easy" onclick="hifzGrade('${key}',2)">ممتاز</button>
  </div></section>`;
}
function hifzPlan(){
  hifzStyle();let s=hifzState();
  if(!s){
    let [lastN,lastA]=get('last',[67,1]);
    view(14,`<div class="hifz"><h2>خطة الحفظ والمراجعة الذكية</h2>
    <section class="hero"><small>تتكيف معك على جهازك</small><h2>احفظ قليلًا، وراجع في الوقت المناسب</h2>
    <p style="color:#f5d696">نقسم الحفظ إلى مقاطع صغيرة، ونباعد المراجعة كلما ثبت المقطع، ونقرّبها إذا كان صعبًا. دون إنترنت ودون تكلفة.</p></section>
    <section class="card"><label class="field">السورة<select id="hifzSura">${Q.map(x=>`<option value="${x.id}" ${x.id===lastN?'selected':''}>${x.name}</option>`).join('')}</select></label>
    <label class="field">ابدأ من آية<input id="hifzStart" type="number" min="1" value="${lastA}"></label>
    <label class="field">آيات جديدة كل يوم<select id="hifzPerDay">${[3,5,7,10].map(d=>`<option value="${d}" ${d===5?'selected':''}>${ar(d)} آيات</option>`).join('')}</select></label>
    <button class="primary" style="width:100%;min-height:54px;font-weight:bold" onclick="hifzStart()">ابدأ الخطة</button></section></div>`);
    return;
  }
  let total=Q[s.n-1].verses.length,seg=hifzSegment(s),due=hifzDue(s);
  let pct=Math.round(Math.min(total,s.done||0)/total*100);
  view(14,`<div class="hifz"><h2>خطة الحفظ والمراجعة الذكية</h2>
  <section class="hero"><small>سورة ${Q[s.n-1].name}</small><h2>${ar(pct)}٪ من السورة</h2>
  <progress max="100" value="${pct}"></progress>
  <div class="stats"><div class="stat"><b>${ar(s.done||0)}</b><small>آية محفوظة</small></div><div class="stat"><b>${ar(due.length)}</b><small>مراجعة اليوم</small></div><div class="stat"><b>${ar(s.perDay)}</b><small>آيات جديدة يوميًا</small></div></div></section>
  <h3>مراجعة اليوم ${due.length?'('+ar(due.length)+')':''}</h3>
  ${due.length?due.map(([k,it])=>hifzCard(k,it)).join(''):'<section class="empty">لا مراجعة مستحقة اليوم. أحسنت 🌿</section>'}
  <h3>الحفظ الجديد</h3>
  ${seg?`<section class="card"><h3>الآيات ${ar(seg.from)} إلى ${ar(seg.to)}</h3>
    <div class="versebox">${Q[s.n-1].verses.slice(seg.from-1,seg.to).map(v=>`<div class="verse">${v.text} <small>﴿${ar(v.id)}﴾</small></div>`).join('')}</div>
    <div class="actions"><button onclick="read(${s.n},${seg.from})">افتح في المصحف</button>
    <button onclick="correctionOpen(${s.n},${seg.from},${seg.to})">سمّع وصحّح</button>
    <button class="primary wide" onclick="hifzFinishNew()">أتممت الحفظ ✓</button></div></section>`
    :'<section class="empty">أتممت حفظ السورة في هذه الخطة 🎉 واصل المراجعة المستحقة أعلاه.</section>'}
  <button class="line reset" onclick="hifzReset()">إعادة ضبط الخطة</button></div>`);
}
