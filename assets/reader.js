const paths={
 book:'M12 6Q7 3 2 5V19Q7 17 12 20Q17 17 22 19V5Q17 3 12 6V20',
 tools:'M3 3H10V10H3ZM14 3H21V10H14ZM3 14H10V21H3ZM14 14H21V21H14Z',
 sound:'M3 14V11A9 9 0 0 1 21 11V14M3 14Q3 12 7 12V20Q3 20 3 17ZM21 14Q21 12 17 12V20Q21 20 21 17Z',
 shelf:'M3 4H7V20H3ZM8 4H12V20H8ZM13 5L17 4L22 19L18 20ZM4 8H6M9 16H11',
 moon:'M20 16A9 9 0 0 1 8 4A9 9 0 1 0 20 16Z',
 mark:'M5 3H19V21L12 16L5 21Z',
 search:'M17 10A7 7 0 1 1 3 10A7 7 0 1 1 17 10M15 15L21 21',
 dua:'M11 21V13L7 7Q5 6 6 9L8 13L4 5Q2 4 2 7L4 16L9 21M13 21V13L17 7Q19 6 18 9L16 13L20 5Q22 4 22 7L20 16L15 21',
 clock:'M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12M12 6V12L16 14',
 list:'M4 6H16M4 12H16M4 18H16M20 6H21M20 12H21M20 18H21',
 note:'M4 4H14M4 4V20H20V12M9 15L10 11L19 2L22 5L13 14Z',
 bell:'M18 16H6c2-2 3-4 3-7a3 3 0 0 1 6 0c0 3 1 5 3 7ZM10 20a2 2 0 0 0 4 0',
 gear:'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z',
 menu:'M4 7h16M4 12h16M4 17h16',
 play:'M8 5v14l11-7Z',
 pause:'M7 5h4v14H7ZM13 5h4v14h-4Z',
 next:'M6 5l8 7-8 7V5ZM18 5v14',
 prev:'M18 5l-8 7 8 7V5ZM6 5v14',
 repeat:'M17 2l4 4-4 4M21 6H8a4 4 0 0 0-4 4v1M7 22l-4-4 4-4M3 18h13a4 4 0 0 0 4-4v-1',
 compass:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM15 9l-2 6-4-2 2-6Z',
 bead:'M12 21a8 8 0 1 1 8-8M12 3v3M20 13h-3',
 star:'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8Z',
 dots:'M5 12h.01M12 12h.01M19 12h.01',
 back:'M15 5l-7 7 7 7',
 home:'M4 11L12 4L20 11V20H14V14H10V20H4Z',
 chart:'M5 20V10M12 20V4M19 20v-7',
 mic:'M12 15a3 3 0 0 1-3-3V6a3 3 0 1 1 6 0v6a3 3 0 0 1-3 3ZM5 11a7 7 0 0 0 14 0M12 18v3',
 download:'M12 3v12M6 10l6 6 6-6M4 21h16',
 trash:'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6',
 check:'M4 12l5 5L20 6',
 x:'M6 6l12 12M18 6L6 18'};
const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[k]+'"/></svg>';
const A=[null],starts=[0],notes=get('notes',{}),seen=get('seen',{}),bar=document.querySelector('header');
for(let s of Q){starts.push(A.length);for(let v of s.verses)A.push({...v,n:s.id,key:s.id+':'+v.id})}
const locate=(arr,id)=>{let i=1;while(arr[i+1]<=id)i++;return i};
let pg=1,focus=0,curPageSurah='',curPageJuz=1,zoom=Math.max(0,+L.zoom||0);
const navs=[['book','القراءة'],['tools','الأدوات'],['dua','الأذكار'],['sound','الاستماع'],['shelf','الكتب']];
let playing=false,repeat=L.repeat==='1',navIdx=0;
function nav(i){navIdx=i;document.querySelector('nav').innerHTML='<div class="navhandle" role="button" aria-label="اسحب الشريط لأعلى أو لأسفل"><i></i></div><div class="homenav readnav">'+[['home','الرئيسية','homeScreen()',''],['book','المصحف','resume()','on'],['mic','التسميع','correctionOpen()','micgold'],['mark','الحفظ','hifzPlan()',''],['gear','الإعدادات','settings()','']].map(([k,t,fn,c])=>`<button class="${c}" onclick="${fn}">${icon(k)}<span class="navlabel">${t}</span></button>`).join('')+'</div>';applyNavPos()}
let chromeTimer=0;
function setChrome(show){document.body.classList.toggle('chrome',!!show);clearTimeout(chromeTimer);if(show&&navCollapsed){navCollapsed=false;saveNavPos()}applyNavPos();if(show&&mode===6)chromeTimer=setTimeout(()=>{if(mode===6&&!$('shade'))setChrome(false)},6000)}
function pokeChrome(){if(document.body.classList.contains('chrome'))setChrome(true)}
document.addEventListener('pointerdown',e=>{if(e.target.closest('header,nav,.floatcaps'))pokeChrome()},true);
function go(i){[resume,tools,dhikr,audio,books][i]()}
function closeSheet(){document.body.querySelector('#shade')?.remove();if(window.correctionStop&&mode!==7)correctionStop()}
function back(){if($('shade'))closeSheet();else if(mode===6&&document.body.classList.contains('chrome'))setChrome(false);else if(mode!==6&&mode!==10)homeScreen();else return false;return true}
function night(){L.night=document.body.classList.toggle('dark')?'1':'0'}
function sheet(title,h){closeSheet();document.body.insertAdjacentHTML('beforeend',`<div id="shade" onclick="if(event.target===this)closeSheet()"><div class="sheet"><div class="row"><b class="grow">${title}</b><button onclick="closeSheet()">إغلاق ×</button></div>${h}</div></div>`)}
function nextPrayerText(){try{let i=+L.city||0,[name,x,y]=cities[i];if(i===7)[x,y]=get('coords',[24.714,46.675]);let pt=new adhan.PrayerTimes(new adhan.Coordinates(x,y),new Date(),adhan.CalculationMethod[L.method||'UmmAlQura']()),now=new Date();for(let j=0;j<keys.length;j++)if(pt[keys[j]]>now)return prayers[j]+' '+pt[keys[j]].toLocaleTimeString('ar-EG',{hour:'2-digit',minute:'2-digit'});return 'الفجر غدًا'}catch(e){return ''}}
function prayerCapText(){let t=nextPrayerText();let m=t.match(/^(\S+)\s+(.+)$/);return m?m[1]+' - '+m[2].replace(/\s*(ص|م)$/,''):t}
function headerBar(sub){if(mode===6){bar.innerHTML=`<div class="readtop"><span class="pageinfo">سورة ${curPageSurah} · الجزء ${ar(curPageJuz)}</span><span class="grow"></span><button class="circle sm" aria-label="بحث" onclick="home();setTimeout(()=>$('find')&&$('find').focus(),50)">${icon('search')}</button><button class="circle sm" aria-label="العلامات المرجعية" onclick="bookmarks()">${icon('mark')}</button><button class="circle sm" aria-label="الوضع الليلي" onclick="night()">${icon('moon')}</button><button class="circle sm" aria-label="الإعدادات" onclick="settings()">${icon('gear')}</button></div>`;return}bar.innerHTML=`<div class="toprow"><button class="circle" aria-label="القائمة" onclick="tools()">${icon('menu')}</button><button class="circle" aria-label="التنبيهات" onclick="notifications()">${icon('bell')}<span class="dot"></span></button><button class="searchcap" onclick="home();setTimeout(()=>$('find')&&$('find').focus(),50)">${icon('search')}بحث</button><button class="circle" aria-label="الإعدادات" onclick="options()">${icon('gear')}</button></div>${sub?`<div class="subcap">${sub}</div>`:''}`}
/* الشريط السفلي متحرك: اسحب المقبض لأعلى لرفعه أو لأسفل لطيّه حتى لا
   يغطي المحتوى أثناء التسميع، واضغط المقبض للطي/الفتح. الموضع محفوظ. */
let navLift=Math.max(0,Math.min(320,+L.navLift||0)),navCollapsed=L.navCollapsed==='1';
function applyNavPos(){const n=document.querySelector('nav');if(!n)return;
 const home=!!n.querySelector('.homenav');
 if(document.body.classList.contains('reading')&&!document.body.classList.contains('chrome')){n.style.transform='';return}
 n.classList.toggle('navcollapsed',navCollapsed&&home);
 /* تحويل مباشر على العنصر نفسه (لا متغير CSS) حتى يتحرك الشريط فورًا
    مع الإصبع في WebView، ويُلغى في شاشة القراءة حتى لا يزحزح مشغّلها. */
 n.style.transform=home?(innerWidth>=760?`translate(-50%,${-navLift}px)`:`translateY(${-navLift}px)`):'';
 /* كبسولات السابق/التالي/رقم الصفحة تتبع الشريط السفلي نفسه:
    موضع ثابت كان يغطيه الشريط لأن ارتفاعه يكبر بمنطقة الأمان
    السفلية (حشوة sab داخل الشريط وموضعه sab+10) ولأنه قابل
    للسحب لأعلى. نحسب موضعها من ارتفاعه الفعلي ورفعته الحالية
    فتبقى فوق حافته العلوية دائمًا بفجوة 8px مهما سُحب. */
 const caps=document.querySelector('.floatcaps');
 if(caps&&home){const sab=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sab'))||0;
  caps.style.bottom=(sab+10+n.offsetHeight+(navCollapsed?0:navLift)+8)+'px'}
 const h=n.querySelector('.navhandle');
 if(h)h.setAttribute('aria-label',navCollapsed?'إظهار الشريط السفلي':'اسحب الشريط لأعلى أو لأسفل، أو اضغط لطيّه')}
function saveNavPos(){L.navLift=navLift;L.navCollapsed=navCollapsed?'1':'0'}
/* السحب من أي مكان في الشريط (لا المقبض وحده): حركة أكثر من ٨px تبدأ
   السحب وتمنع نقرة الزر، والضغطة القصيرة على الأزرار تعمل عاديًا،
   والضغطة على المقبض تطوي/تفتح. pointer وtouch معًا لتوافق WebView. */
let navDrag=null,navSuppressClickUntil=0;
function navDragStart(navEl,y,id,onHandle){
 if(navDrag)return;
 navDrag={navEl,y0:y,lift0:navLift,collapsed0:navCollapsed,id,moved:false,onHandle}}
function navDragMove(y,ev){
 const d=navDrag;if(!d)return;
 const dy=y-d.y0;
 if(!d.moved&&Math.abs(dy)<=8)return;
 d.moved=true;if(ev&&ev.cancelable)ev.preventDefault();
 d.navEl.classList.add('navdragging');
 if(d.collapsed0){if(dy<-24){navCollapsed=false;navLift=Math.min(120,-dy-24)}}
 else{const raw=d.lift0-dy;
  if(raw<-56){navCollapsed=true;navLift=0}
  else{navCollapsed=false;navLift=Math.max(0,Math.min(Math.round(innerHeight*.55),raw))}}
 applyNavPos()}
function navDragEnd(){
 const d=navDrag;if(!d)return;navDrag=null;
 d.navEl.classList.remove('navdragging');
 if(d.moved)navSuppressClickUntil=Date.now()+400;
 else if(d.onHandle)navCollapsed=!navCollapsed;
 if(navCollapsed)navLift=0;
 applyNavPos();saveNavPos()}
document.addEventListener('click',e=>{
 if(Date.now()<navSuppressClickUntil&&e.target.closest&&e.target.closest('nav')){
  e.preventDefault();e.stopPropagation()}},true);
document.addEventListener('pointerdown',e=>{
 const navEl=e.target.closest&&e.target.closest('nav');
 if(!navEl||!navEl.querySelector('.homenav'))return;
 navDragStart(navEl,e.clientY,e.pointerId,!!e.target.closest('.navhandle'));
});
document.addEventListener('pointermove',e=>{
 if(navDrag&&e.pointerId===navDrag.id)navDragMove(e.clientY,e)});
document.addEventListener('pointerup',e=>{
 if(navDrag&&e.pointerId===navDrag.id)navDragEnd()});
document.addEventListener('pointercancel',e=>{
 if(navDrag&&e.pointerId===navDrag.id)navDragEnd()});
document.addEventListener('touchstart',e=>{
 const t=e.changedTouches[0];
 const navEl=t.target.closest&&t.target.closest('nav');
 if(!navEl||!navEl.querySelector('.homenav'))return;
 navDragStart(navEl,t.clientY,'t'+t.identifier,!!t.target.closest('.navhandle'))},
 {passive:true});
document.addEventListener('touchmove',e=>{
 if(!navDrag)return;
 for(const t of e.changedTouches)
  if('t'+t.identifier===navDrag.id)navDragMove(t.clientY,e)},{passive:false});
const navTouchEnd=e=>{
 if(!navDrag)return;
 for(const t of e.changedTouches)
  if('t'+t.identifier===navDrag.id)navDragEnd()};
document.addEventListener('touchend',navTouchEnd);
document.addEventListener('touchcancel',navTouchEnd);
function homeNav(i){document.querySelector('nav').innerHTML='<div class="navhandle" role="button" aria-label="اسحب الشريط لأعلى أو لأسفل"><i></i></div><div class="homenav">'+[['home','الرئيسية','homeScreen()'],['mark','العلامات','bookmarks()'],['mic','التسميع','correctionOpen()','micgold'],['chart','الإنجازات','achievements()'],['gear','الإعدادات','settings()']].map(([k,t,fn,c],j)=>`<button class="${c||''} ${i===j?'on':''}" onclick="${fn}">${icon(k)}<span class="navlabel">${t}</span></button>`).join('')+'</div>';applyNavPos()}
function view(m,h){if(m!==7&&window.correctionStop)correctionStop();closeSheet();document.body.classList.remove('full');document.body.classList.toggle('reading',m===6);document.body.classList.toggle('homemode',m===10);legacyView(m,h);if(m===6)nav(0);else homeNav(({10:0,1:1,7:2,11:3,12:4})[m]??0);headerBar('');if(m===6)setChrome(false);else{clearTimeout(chromeTimer);document.body.classList.remove('chrome')}}
function notifications(){view(9,`<h2>التنبيهات</h2><div class="hadith"><h3>حديث اليوم</h3><div class="verse">«إنما الأعمال بالنيات، وإنما لكل امرئ ما نوى»</div><span class="src">متفق عليه</span><p>النية أساس قبول العمل، فاستحضر نيتك قبل القراءة والعبادة.</p></div><section><b>الصلاة القادمة</b><p>${nextPrayerText()}</p><button class="primary" onclick="prayer()">مواقيت الصلاة والقبلة</button></section>`)}
function toggleRepeat(){repeat=!repeat;L.repeat=repeat?'1':'0';nav(navIdx);toast(repeat?'تكرار السورة مفعّل':'تكرار السورة متوقف')}
function playSura(n){L.sura=n;playing=true;if(D)D.listen(n);nav(navIdx)}
function togglePlay(){if(!playing){playSura(+L.sura||current||1)}else{playing=false;if(D)D.pause();nav(navIdx)}}
function resume(){let [n,a]=get('last',[1,1]);read(n,a,false)}
function read(n,a=1,show=true){let id=starts[n]+a-1;page(locate(P,id),show?id:0,id)}
/* ===== صفحات مصحف المدينة الرسمية (مجمع الملك فهد 1441هـ، حفص) =====
   الصفحة الواحدة تُحمَّل عند الحاجة فقط من CDN بصيغة SVG مضغوطة بالنقل
   (Brotli ~180KB للصفحة) وتُحفظ في كاش HTTP الثابت + كاش ذاكرة، مع
   تحميل مسبق للصفحة التالية. لا تُحزم الصفحات في التطبيق ولا تُنزَّل
   الحزمة الكاملة. النص رسم المجمع نفسه بلا أي تعديل أو قص أو إعادة ترتيب. */
const PAGE_CDN='https://cdn.quran.ws/svg/elements/v2.0.0/words/pages/';
const pageCache=new Map();let pageToken=0;
function pageUrl(p){return PAGE_CDN+String(p).padStart(3,'0')+'.svg'}
async function fetchPage(p){
 if(pageCache.has(p)){let v=pageCache.get(p);pageCache.delete(p);pageCache.set(p,v);return v}
 let cache=null;try{cache=await caches.open('madani-pages-v1')}catch(e){}
 if(cache){try{let hit=await cache.match(pageUrl(p));if(hit){let s=await readCachedPage(hit);rememberPage(p,s);markPageCached(p);return s}}catch(e){}}
 let ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),25000),res;
 try{res=await fetch(pageUrl(p),{signal:ctl.signal,cache:'force-cache'})}finally{clearTimeout(timer)}
 if(!res.ok)throw new Error('page '+p+' http '+res.status);
 let svg=await res.text();
 if(!svg.includes('data-edition="kfgqpc-1441"')||!svg.includes('data-page="'+p+'"'))throw new Error('page '+p+' provenance');
 svg=svg.replace(/<script[\s\S]*?<\/script>/gi,'').replace(/\son\w+="[^"]*"/gi,'');
 if(cache){try{await cache.put(pageUrl(p),await packPage(svg))}catch(e){}}
 rememberPage(p,svg);markPageCached(p);return svg}
async function packPage(svg){
 try{let stream=new Blob([svg]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Response(await new Response(stream).blob(),{headers:{'Content-Type':'application/gzip','X-Page-Encoding':'gzip'}})}
 catch(e){return new Response(svg,{headers:{'Content-Type':'image/svg+xml'}})}}
async function readCachedPage(hit){
 if(hit.headers.get('X-Page-Encoding')==='gzip'&&window.DecompressionStream){
  let stream=(await hit.blob()).stream().pipeThrough(new DecompressionStream('gzip'));
  return await new Response(stream).text()}
 return await hit.text()}
function cachedPages(){return new Set(get('dlPages',[]))}
function markPageCached(p){let s=cachedPages();if(!s.has(p)){s.add(p);set('dlPages',[...s].sort((a,b)=>a-b))}}
function rememberPage(p,svg){pageCache.set(p,svg);while(pageCache.size>6)pageCache.delete(pageCache.keys().next().value)}
function prefetchPage(p){if(p>=1&&p<=604&&!pageCache.has(p))fetchPage(p).catch(()=>{})}
async function loadOfficialPage(p,selected){
 const token=++pageToken,ink=$('ink');if(!ink)return;
 ink.innerHTML='<div class="pageload"><span class="spinner"></span>جارٍ تحميل صفحة '+ar(p)+' من مصحف المدينة…</div>';fit();
 try{
  const svg=await fetchPage(p);
  if(token!==pageToken||mode!==6||pg!==p)return;
  ink.innerHTML=svg;
  const el=ink.querySelector('svg');if(el){el.classList.add('facsimile');el.setAttribute('preserveAspectRatio','none');
  // صفحتا الفاتحة وأول البقرة نصّهما في وسط الصفحة وحواليه هامش
  // فارغ ضخم في رسم المجمع؛ نقصّ الهامش الفارغ فقط من العرض
  // (لا حرف يُقص) فيكبر النص ويملأ الصفحة أكثر.
  if(p<=2)el.setAttribute('viewBox','40 92 265 366');el.setAttribute('role','img');el.setAttribute('aria-label','صفحة '+ar(p)+' من مصحف المدينة النبوية')}
  markSelected(selected);fit();
  prefetchPage(p+1);prefetchPage(p-1);
 }catch(e){
  if(token!==pageToken||mode!==6||pg!==p)return;
  ink.innerHTML='<div class="pageload">تعذّر تحميل الصفحة. تأكد من الاتصال بالإنترنت، فالصفحات الرسمية تُحمَّل عند الحاجة وتُحفظ بعد فتحها.<br><button class="primary" onclick="page('+p+','+(selected||0)+','+(selected||0)+')">إعادة المحاولة</button></div>';fit()}}
function markSelected(id){
 document.querySelectorAll('#ink [data-ayah-key]').forEach(el=>{
  let on=!!id&&A[id]&&el.dataset.ayahKey===A[id].key;
  el.classList.toggle('hit',on);
  el.classList.toggle('flagged',!!marks[el.dataset.ayahKey])})}

function page(p,selected=0,id=0){
 if(p<1||p>604)return;pg=p;focus=selected;let v=A[id||P[p]],s=Q[v.n-1];current=v.n;
 set('last',[v.n,v.id]);L.lastPage=p;seen[p]=1;set('seen',seen);
 // بطلب عمر: لا شريطين مزخرفين يغطيان الفراغ؛ الصفحة نفسها تتمدد
 // رأسيًا لتملأ طول الشاشة كله، واسم السورة والجزء يظهران مع
 // الأيقونات فقط في الشريط العلوي، ورقم الصفحة في كبسولة التنقل.
 let fv=A[P[p]],fs=Q[fv.n-1];curPageSurah=fs.name;curPageJuz=locate(J,P[p]);
 view(6,`<div class="paper" id="paper"><div class="pageframe" id="pageframe"><div id="ink"></div></div></div><div class="floatcaps"><button class="cap navcap" ${p<=1?'disabled':''} onclick="page(${p-1})">السابق ›</button><button class="cap pagecap" onclick="jumpPage()"><span>صفحة ${ar(p)} من ${ar(604)}</span><span class="prog"><i style="width:${Math.round(p/604*100)}%"></i></span></button><button class="cap navcap" ${p>=604?'disabled':''} onclick="page(${p+1})">‹ التالي</button></div>`);
 gestures();loadOfficialPage(p,selected)}
function fit(){
 if(mode!==6)return;const ink=$('ink'),box=$('paper');if(!ink||!box)return;
 const cs=getComputedStyle(box),w=box.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight),h=box.clientHeight-parseFloat(cs.paddingTop)-parseFloat(cs.paddingBottom);if(w<=0||h<=0)return;
 // بطلب عمر: ارتفاع الصفحة نفسها أكبر ما يمكن لتملأ طول الشاشة،
 // بلا شريطين مزخرفين يغطيان الفراغ. الصفحة الرسمية تتمدد رأسيًا
 // (preserveAspectRatio=none على الـSVG) لملء الإطار كله بأكبر عرض
 // ممكن، بلا قص أي حرف وبلا تعديل محتوى رسم المجمع. حجم الصفحة
 // ثابت في حالتي إظهار الأيقونات وإخفائها؛ الأيقونات والشريط
 // السفلي طبقة عائمة فوقها فلا تصغر ولا تهتز ولا تبان جوانب خضراء.
 // وبالتكبير اليدوي تكبر الصفحة بنسبة أصلها وتُمرَّر بالسحب.
 const ratio=550/345;
 const scale=1+Math.max(0,zoom)/12;
 box.classList.toggle('zoomed',zoom>0);
 let width,height;
 if(zoom>0){width=(w-4)*scale;height=width*ratio}
 else{width=w-4;height=h-4}
 ink.style.width=width+'px';ink.style.height=height+'px';
 ink.style.margin=zoom>0?'0':'0 auto';
 box.style.touchAction='none';
 const hit=ink.querySelector('.hit');
 if(hit&&scale>1&&hit.getBoundingClientRect){let br=hit.getBoundingClientRect(),pr=box.getBoundingClientRect();box.scrollTop+=br.top-pr.top-h/3;box.scrollLeft+=br.left-pr.left+br.width/2-w/2}
 else if(!fit.keepScroll){box.scrollTop=0;box.scrollLeft=0}
}
window.addEventListener('resize',()=>{fit.keepScroll=true;fit();fit.keepScroll=false});
function full(){setChrome(!document.body.classList.contains('chrome'))}
function gestures(){let x,y,lx,ly,t,held=false,axis='',b=$('paper');
 b.oncontextmenu=e=>e.preventDefault();
 b.onpointerdown=e=>{x=lx=e.clientX;y=ly=e.clientY;held=false;axis='';let a=e.target.closest&&e.target.closest('[data-ayah-key]');clearTimeout(t);if(a)t=setTimeout(()=>{held=true;let [n,av]=a.dataset.ayahKey.split(':').map(Number);verse(starts[n]+av-1)},490);try{b.setPointerCapture(e.pointerId)}catch(_){}};
 b.onpointermove=e=>{let dx=e.clientX-x,dy=e.clientY-y;
  if(Math.abs(dx)+Math.abs(dy)>12)clearTimeout(t);
  // محور واحد يُحسم مبكرًا: أفقي للتقليب أو عمودي للتمرير اليدوي،
  // فلا يتداخل تمرير المتصفح مع التقليب ولا تظهر صفحتان معًا.
  if(!axis&&Math.max(Math.abs(dx),Math.abs(dy))>14)axis=Math.abs(dx)>Math.abs(dy)?'x':'y';
  if(axis==='y'||zoom>0){b.scrollTop-=e.clientY-ly;if(zoom>0)b.scrollLeft-=e.clientX-lx}
  lx=e.clientX;ly=e.clientY};
 b.onpointercancel=()=>{held=true;clearTimeout(t)};
 b.onpointerup=e=>{clearTimeout(t);if(held)return;let dx=e.clientX-x,dy=e.clientY-y;
  if(zoom<=0&&axis==='x'&&Math.abs(dx)>48)page(pg+(dx>0?1:-1));
  else if(Math.abs(dx)+Math.abs(dy)<10)full()};
}
function verse(i){let v=A[i];set('last',[v.n,v.id]);focus=i;
 markSelected(i);
 sheet(Q[v.n-1].name+' · آية '+ar(v.id),`<div class="row"><button onclick="toggleMark()">${marks[v.key]?'★ إزالة العلامة':'☆ علامة'}</button><button onclick="transfer(false)">نسخ</button><button onclick="transfer(true)">مشاركة</button><button onclick="audio(${v.n})">سماع السورة</button></div><details open><summary>التفسير الميسّر</summary>${v.tafsir} ${v.notes||''}<br><small>QuranEnc.com · V1.0.1</small></details><details><summary>الترجمة الإنجليزية</summary><p dir="ltr">${v.translation}</p></details><textarea id="note" placeholder="ملاحظتي على الآية"></textarea><button onclick="saveNote()">حفظ الملاحظة</button>`);$('note').value=notes[v.key]||''}
function toggleMark(){let k=A[focus].key;if(marks[k])delete marks[k];else marks[k]=true;set('marks',marks);page(pg,focus,focus)}
function saveNote(){let k=A[focus].key,val=$('note').value.trim();if(val)notes[k]=val;else delete notes[k];set('notes',notes);page(pg,focus,focus);toast('تم الحفظ')}
function transfer(share){let v=A[focus],str=v.text+' ['+Q[v.n-1].name+' '+ar(v.id)+']';if(D)share?D.share(str):D.copy(str)}
function jumpPage(){sheet('الانتقال إلى صفحة','<input id="number" type="number" min="1" max="604" value="'+pg+'"><button class="primary" onclick="enterPage()">انتقال</button>')}
function enterPage(){let p=+$('number').value;if(Number.isInteger(p)&&p>=1&&p<=604)page(p);else toast('اختر صفحة من ١ إلى ٦٠٤')}
function options(){sheet('خيارات القراءة',`<div class="row"><button onclick="changeSize(2)">تكبير +</button><button onclick="changeSize(-2)">تصغير −</button><button onclick="changeSize(0)">تلقائي</button></div><div class="row"><button onclick="night()">نهاري / ليلي</button><button onclick="listRead(current,get('last',[1,1])[1])">عرض الآيات</button></div><button class="line" onclick="audio(current)">استماع لسورة ${Q[current-1].name}</button><button class="line" onclick="jumpPage()">الانتقال إلى صفحة</button><p>عند التكبير اسحب لتحريك الصورة واستخدم الأسهم لتغيير الصفحة. بالحجم التلقائي اسحب يمينًا للتقدّم ويسارًا للرجوع. المس الصفحة أو الآية لإظهار لوحة التحكم (البحث والتشغيل والأيقونات) وإخفائها، وتختفي لوحدها بعد ثوانٍ. واضغط مطوّلًا على آية لتفسيرها أو حفظها ومشاركتها.</p>`)}
function changeSize(d){L.zoom=zoom=d?Math.max(0,Math.min(24,zoom+d)):0;fit()}
const chips='<div class="chips"><button onclick="home()">السور</button><button onclick="parts()">الأجزاء</button><button onclick="bookmarks()">العلامات</button><button onclick="jumpPage()">صفحة</button></div>';
function parts(){view(0,chips+J.slice(1,31).map((id,i)=>`<button class="line" onclick="read(${A[id].n},${A[id].id})"><b class="grow">الجزء ${ar(i+1)}</b>${Q[A[id].n-1].name} · ص ${ar(locate(P,id))}</button>`).join(''))}
function tools(){let total=Object.keys(seen).length;view(15,`<h2>أدوات المسلم</h2><section><b>ختمتك · صفحات فتحتها ${ar(total)} من ٦٠٤</b><progress style="width:100%" max="604" value="${total}"></progress></section><div class="tiles toolist">${[['book','الختمة','خطة قراءة يومية','plan()','#f6ecd2','#8a5f16'],['dua','أذكار','الصباح والمساء','dhikr()','#fbf0cd','#9a6d1f'],['clock','مواقيت الصلاة','الأذان والتنبيهات','prayer()','#f4e2ae','#7c4a12'],['compass','القبلة','اتجاه الكعبة','prayer()','#f6e9d8','#96602a'],['chart','حفظ ذكي','خطة حفظ ومراجعة تتكيف معك','hifzPlan()','#efe0ba','#6e4318'],['bead','المسبحة','عدّاد التسبيح','dhikr()','#fdf3d8','#b98a2e'],['mic','تصحيح التلاوة','المصحف يصحّح قراءتك','correctionOpen()','#f0dcab','#5d3714'],['search','البحث','سور وآيات وملاحظات','home()','#f6ecd2','#8a5f16'],['mark','العلامات','صفحاتك المحفوظة','bookmarks()','#f6e9d8','#96602a'],['download','التحميلات','المصحف والتلاوة دون إنترنت','downloads()','#efe0ba','#6e4318'],['moon','المظهر الليلي','نهاري / ليلي','night()','#e8dcc0','#4c2c0d']].map(([k,t,d,fn,bg,fg])=>`<button onclick="${fn}"><span class="tic" style="background:${bg};color:${fg}">${icon(k)}</span>${t}<small>${d}</small></button>`).join('')}</div>`)}
function myNotes(){view(9,'<h2>ملاحظاتي</h2>');for(let key in notes){let [n,a]=key.split(':').map(Number),b=document.createElement('button');b.className='line';b.textContent=Q[n-1].name+' · '+ar(a)+' — '+notes[key];b.onclick=()=>{read(n,a);verse(starts[n]+a-1)};root.append(b)}if(!Object.keys(notes).length)root.insertAdjacentHTML('beforeend','<p>اضغط مطولًا على آية لإضافة ملاحظة.</p>')}
function plan(){let days=+L.days||30;view(9,`<h2>خطة الختمة</h2><select onchange="L.days=this.value;plan()">${[7,10,15,20,30,60].map(d=>`<option value="${d}" ${d===days?'selected':''}>${ar(d)} يومًا</option>`).join('')}</select>`+Array.from({length:days},(_,i)=>`<button class="line" onclick="page(${1+Math.floor(i*604/days)})">اليوم ${ar(i+1)}　·　ص ${ar(1+Math.floor(i*604/days))} إلى ${ar(Math.floor((i+1)*604/days))}</button>`).join(''))}
function books(){view(8,'<h2>كتب التفسير والمكتبة</h2><p>التفسير والترجمة متاحان دون إنترنت</p>'+[['التفسير الميسّر','مجمع الملك فهد · QuranEnc.com','#7a4a21'],['ترجمة المعاني الإنجليزية','Sahih International','#8a5f16']].map(([t,d,c],i)=>`<button class="bookcard" onclick="volume(${i},${+L['vol'+i]||1})"><span class="bookcover" style="background:linear-gradient(160deg,${c},#3d2c17)">۞</span><span class="grow"><b>${t}</b><small style="display:block">${d}</small></span>‹</button>`).join(''))}
function volume(i,n){L['vol'+i]=n;view(8,'<button onclick="books()">‹ المكتبة</button><select onchange="volume('+i+',+this.value)">'+Q.map(s=>`<option value="${s.id}" ${s.id===n?'selected':''}>${s.name}</option>`).join('')+'</select><small>'+(i?'Sahih International':'التفسير الميسّر · QuranEnc.com V1.0.1')+'</small>'+Q[n-1].verses.map(v=>`<section><button onclick="read(${n},${v.id})">الآية ${ar(v.id)}</button><div class="verse">${v.text}</div><div dir="${i?'ltr':'rtl'}">${i?v.translation:v.tafsir+' '+(v.notes||'')}</div></section>`).join(''))}

/* ===== الشاشة الرئيسية طبق الأصل ===== */
const svgArt={
 mosque:`<svg class="heroart" viewBox="0 0 320 300" aria-hidden="true"><defs><radialGradient id="hg" cx="38%" cy="30%"><stop offset="0" stop-color="#ffe9b0"/><stop offset=".55" stop-color="#c99b4a" stop-opacity=".55"/><stop offset="1" stop-color="#06382e" stop-opacity="0"/></radialGradient><linearGradient id="pg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff7df"/><stop offset="1" stop-color="#e8d5a8"/></linearGradient></defs><rect width="320" height="300" fill="url(#hg)"/><g fill="none" stroke="#e9c877" stroke-width="3" opacity=".85"><path d="M40 300V130Q40 60 105 25Q170 60 170 130V300"/><path d="M62 300V140Q62 82 105 52Q148 82 148 140V300"/><path d="M185 300V150Q185 95 235 68Q285 95 285 150V300"/></g><g stroke="#ffe9b0" stroke-width="2" opacity=".5"><path d="M105 60L60 300M105 60L105 300M105 60L155 300"/></g><g><path d="M28 205Q88 178 148 198V248Q88 228 28 252Z" fill="#0a5c43" stroke="#d9b45c" stroke-width="3"/><path d="M268 205Q208 178 148 198V248Q208 228 268 252Z" fill="#0a5c43" stroke="#d9b45c" stroke-width="3"/><path d="M42 202Q94 182 146 198V240Q94 224 42 244Z" fill="url(#pg)"/><path d="M254 202Q202 182 154 198V240Q202 224 254 244Z" fill="url(#pg)"/><path d="M148 198V248" stroke="#b98a2e" stroke-width="3"/><g stroke="#c9a45c" stroke-width="2" opacity=".7"><path d="M58 208Q96 194 134 204M58 220Q96 206 134 216M166 204Q204 194 242 208M166 216Q204 206 242 220"/></g><path d="M70 252L226 292M226 252L70 292" stroke="#7a4a21" stroke-width="13" stroke-linecap="round"/><path d="M70 252L226 292M226 252L70 292" stroke="#a06a30" stroke-width="5" stroke-linecap="round"/></g></svg>`,
 mic:`<svg class="bannerart" viewBox="0 0 120 120" aria-hidden="true"><defs><linearGradient id="mg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe9a8"/><stop offset=".5" stop-color="#d9a83f"/><stop offset="1" stop-color="#9a6d1f"/></linearGradient></defs><g fill="none" stroke="#e9c877" stroke-width="4" stroke-linecap="round"><path d="M22 42Q10 60 22 78M34 34Q16 60 34 86M98 42Q110 60 98 78M86 34Q104 60 86 86"/></g><rect x="46" y="14" width="28" height="52" rx="14" fill="url(#mg)"/><g stroke="#8a5f16" stroke-width="2" opacity=".65"><path d="M50 26H70M50 34H70M50 42H70M50 50H70"/></g><path d="M38 52Q38 78 60 78Q82 78 82 52" fill="none" stroke="url(#mg)" stroke-width="6"/><path d="M60 78V96M42 104H78" stroke="url(#mg)" stroke-width="7" stroke-linecap="round"/></svg>`,
 book:`<svg class="cardart" viewBox="0 0 160 130" aria-hidden="true"><path d="M38 18L122 8L136 96L52 108Z" fill="#0a5c43" stroke="#c9a45c" stroke-width="3"/><path d="M52 108L136 96L132 108L48 120Z" fill="#f3e5c3"/><path d="M38 18L52 108L48 120L34 30Z" fill="#084c38"/><rect x="56" y="26" width="62" height="62" fill="none" stroke="#e9c877" stroke-width="3" transform="rotate(-6 87 57)"/><path d="M87 36L96 52L112 57L96 62L87 78L78 62L62 57L78 52Z" fill="#e9c877"/><path d="M104 96L108 122L116 112L124 120L120 94Z" fill="#c0392b"/></svg>`,
 phones:`<svg class="cardart" viewBox="0 0 160 130" aria-hidden="true"><path d="M34 92V64Q34 22 80 22Q126 22 126 64V92" fill="none" stroke="#0a5c43" stroke-width="13"/><path d="M34 92V64Q34 22 80 22Q126 22 126 64V92" fill="none" stroke="#d9b45c" stroke-width="3"/><rect x="22" y="62" width="30" height="52" rx="14" fill="#0a5c43" stroke="#d9b45c" stroke-width="3"/><rect x="108" y="62" width="30" height="52" rx="14" fill="#0a5c43" stroke="#d9b45c" stroke-width="3"/><circle cx="123" cy="88" r="10" fill="none" stroke="#e9c877" stroke-width="3"/><path d="M123 80L126 86L132 88L126 90L123 96L120 90L114 88L120 86Z" fill="#e9c877"/></svg>`,
 beads:`<svg class="cardart" viewBox="0 0 160 130" aria-hidden="true"><g fill="#0e7a55" stroke="#064e3b" stroke-width="2">${''}</g><path d="M40 78Q34 26 84 20Q132 26 124 72Q118 104 82 104Q52 104 40 78" fill="none" stroke="#0e7a55" stroke-width="13" stroke-linecap="round" stroke-dasharray="0.1 17"/><circle cx="82" cy="106" r="8" fill="#d9a83f"/><path d="M82 112L70 128M82 112L82 130M82 112L94 128" stroke="#d9a83f" stroke-width="4" stroke-linecap="round"/></svg>`,
 cal:`<svg class="cardart" viewBox="0 0 160 130" aria-hidden="true"><path d="M42 34H118L126 112H34Z" fill="#0a5c43" stroke="#c9a45c" stroke-width="3"/><rect x="50" y="50" width="60" height="48" fill="#fff7df"/><g stroke="#c9a45c" stroke-width="2"><path d="M65 50V98M80 50V98M95 50V98M50 66H110M50 82H110"/></g><path d="M72 76L79 84L92 68" fill="none" stroke="#b98a2e" stroke-width="5" stroke-linecap="round"/><g fill="none" stroke="#d9a83f" stroke-width="4"><circle cx="56" cy="30" r="7"/><circle cx="80" cy="30" r="7"/><circle cx="104" cy="30" r="7"/></g></svg>`};
function recordDay(){let d=new Date().toISOString().slice(0,10),days=get('days',[]);if(!days.includes(d)){days.push(d);set('days',days.slice(-365))}return days}
function homeScreen(){
 recordDay();let [n,a]=get('last',[1,1]),id=starts[n]+a-1,p=locate(P,id);
 view(10,`<div class="homewrap">
 <section class="homehero">${svgArt.mosque}
  <button class="bellbtn" aria-label="التنبيهات" onclick="notifications()">${icon('bell')}</button>
  <div class="herotext"><h1>دولة التلاوة <span class="hstar">✦</span></h1>
  <div class="lastread">${icon('mark')} آخر قراءة</div>
  <div class="lastsura">سورة ${Q[n-1].name}</div>
  <div class="lastpage">صفحة ${ar(p)}</div>
  <button class="continuebtn" onclick="resume()">متابعة القراءة <span>←</span></button></div>
 </section>
 <button class="tasmeebanner" onclick="correctionOpen()">${svgArt.mic}<span class="bannertext"><b>التسميع والتصحيح</b><small>اختبر حفظك وراجع أخطاءك</small></span><span class="bannerchev">‹</span></button>
 <div class="homecards">
  <button class="homecard" onclick="home()">${svgArt.book}<b>المصحف</b></button>
  <button class="homecard" onclick="audio()">${svgArt.phones}<b>الاستماع</b></button>
  <button class="homecard" onclick="dhikr()">${svgArt.beads}<b>الأذكار</b></button>
  <button class="homecard" onclick="ward()">${svgArt.cal}<b>ورد اليوم</b></button>
 </div></div>`)}
function ward(){
 let days=+L.days||30,day=Math.floor(Date.now()/86400000)%days;
 let from=1+Math.floor(day*604/days),to=Math.floor((day+1)*604/days);
 let done=0,first=0;for(let p=from;p<=to;p++){if(seen[p])done++;else if(!first)first=p}
 let s1=Q[A[P[from]].n-1].name,s2=Q[A[P[to]].n-1].name,pct=Math.round(done/(to-from+1)*100);
 view(13,`<h2>ورد اليوم</h2><section class="hero"><small>اليوم ${ar(day+1)} من خطة ${ar(days)} يومًا</small><h2>صفحة ${ar(from)} إلى ${ar(to)}</h2><p style="color:#f5d696">${s1}${s2!==s1?' ← '+s2:''} · ${ar(to-from+1)} صفحة</p><progress style="width:100%" max="100" value="${pct}"></progress><p style="color:#fff">أنجزت ${ar(done)} من ${ar(to-from+1)} صفحة (${ar(pct)}٪)</p><button onclick="page(${first||from})">${first?'ابدأ ورد اليوم':'أتممت ورد اليوم ✓ أعد قراءته'}　←</button></section>
 <select aria-label="مدة خطة الختمة" onchange="L.days=this.value;ward()">${[7,10,15,20,30,60].map(d=>`<option value="${d}" ${d===days?'selected':''}>ختمة في ${ar(d)} يومًا</option>`).join('')}</select>
 <button class="line" onclick="plan()">خطة الختمة كاملة</button>`)}
function achievements(){
 let pages=Object.keys(seen).length,days=get('days',[]).length,pct=Math.round(pages/604*100);
 view(11,`<h2>الإنجازات</h2><section class="hero"><small>تقدم الختمة</small><h2>${ar(pct)}٪</h2><progress style="width:100%" max="604" value="${pages}"></progress><p style="color:#f5d696">فتحت ${ar(pages)} صفحة من ٦٠٤</p></section>
 <div class="line"><b class="grow">صفحات مفتوحة</b>${ar(pages)}</div>
 <div class="line"><b class="grow">أيام استخدام</b>${ar(days)}</div>
 <div class="line"><b class="grow">علامات محفوظة</b>${ar(Object.keys(marks).length)}</div>
 <div class="line"><b class="grow">ملاحظات على الآيات</b>${ar(Object.keys(notes).length)}</div>
 <button class="line" onclick="correctionOpen()">التسميع والتصحيح</button>
 <button class="line" onclick="ward()">ورد اليوم</button><button class="line" onclick="hifzPlan()">خطة الحفظ والمراجعة الذكية</button>`)}

/* ===== التحميلات: المصحف والتلاوة على الجوال للعمل دون إنترنت ===== */
const PAGE_MB=0.18; // متوسط حجم الصفحة المضغوطة بالنقل والتخزين
let dlRun=null; // {from,to,done,total,paused,cancelled}
function mb(n){return ar(Math.round(n*10)/10)+' ميجا'}
function downloads(){
 let cached=cachedPages().size,left=604-cached;
 let n=+L.sura||current||1;
 view(14,`<h2>التحميلات</h2>
 <section class="dlcard"><div class="dlhead"><span class="dlic">${icon('book')}</span><b class="grow">تحميل المصحف على الجوال</b><span class="dlbadge">${ar(cached)} / ${ar(604)} صفحة</span></div>
 <p>صفحات مصحف المدينة الرسمية (مجمع الملك فهد 1441هـ) مضغوطة، صفحة واحدة تلو الأخرى. الحجم الكلي التقريبي ${mb(604*PAGE_MB)}، والمتبقي حوالي ${mb(left*PAGE_MB)}. بعد التحميل تقرأ دون إنترنت.</p>
 <progress id="dlProg" style="width:100%" max="604" value="${cached}"></progress>
 <p id="dlStatus">${cached>=604?'المصحف كامل على جوالك ✓':'المحمّل حتى الآن '+ar(cached)+' صفحة'}</p>
 <div class="row" id="dlBtns"></div>
 <div class="row"><select id="dlJuz" aria-label="تحميل جزء واحد">${Array.from({length:30},(_,i)=>`<option value="${i+1}">الجزء ${ar(i+1)}</option>`).join('')}</select>
 <button onclick="downloadJuz()">${icon('download')} تحميل الجزء</button></div>
 <button class="line danger" onclick="deletePages()">${icon('trash')} مسح صفحات المصحف المحمّلة</button></section>

 <section class="dlcard"><div class="dlhead"><span class="dlic">${icon('sound')}</span><b class="grow">تلاوة مشاري راشد العفاسي</b></div>
 <p>حمّل تلاوة سورة على جوالك واستمع دون إنترنت. التشغيل يفضّل النسخة المحمّلة تلقائيًا. تحميل المصحف كاملًا صوتيًا حجمه أكثر من ١٫٥ جيجا تقريبًا.</p>
 <select id="dlSura" aria-label="اختر السورة" onchange="audioDlInfo()">${Q.map(s=>`<option value="${s.id}" ${s.id===n?'selected':''}>${ar(s.id)}. ${s.name}</option>`).join('')}</select>
 <progress id="auProg" style="width:100%;display:none" max="100" value="0"></progress>
 <p id="auStatus"></p>
 <div class="row" id="auBtns"></div>
 <button class="line" onclick="downloadAllAudio()">${icon('download')} تحميل التلاوة كاملة (حجم كبير)</button></section>

 <section class="dlcard"><div class="dlhead"><span class="dlic">${icon('mic')}</span><b class="grow">صوت الآيات لتصحيح التسميع</b></div>
 <p>حمّل صوت آيات السورة المختارة أعلاه (العفاسي) فيعمل زر «اسمع الآية» تحت الخطأ دون إنترنت.</p>
 <progress id="ayProg" style="width:100%;display:none" max="100" value="0"></progress>
 <p id="ayStatus"></p>
 <div class="row"><button onclick="downloadAyahs()">${icon('download')} تحميل آيات السورة</button>
 <button onclick="deleteAyahs()">${icon('trash')} مسح صوت الآيات</button></div></section>`);
 renderDlBtns();audioDlInfo()}
function renderDlBtns(){
 let b=$('dlBtns');if(!b)return;
 if(dlRun&&!dlRun.paused)b.innerHTML=`<button class="primary" onclick="pausePages()">${icon('pause')} إيقاف مؤقت</button><button onclick="cancelPages()">${icon('x')} إلغاء</button>`;
 else if(dlRun&&dlRun.paused)b.innerHTML=`<button class="primary" onclick="resumePages()">${icon('play')} استكمال التحميل</button><button onclick="cancelPages()">${icon('x')} إلغاء</button>`;
 else b.innerHTML=`<button class="primary" onclick="downloadPages(1,604)">${icon('download')} تحميل المصحف كله</button>`}
async function downloadPages(from,to){
 if(dlRun&&!dlRun.paused)return;
 if(!dlRun)dlRun={from,to,done:0,total:to-from+1,paused:false,cancelled:false};
 dlRun.paused=false;renderDlBtns();
 const queue=[];for(let p=from;p<=to;p++)if(!cachedPages().has(p))queue.push(p);
 dlRun.total=queue.length;dlRun.done=0;
 let failed=0;
 async function worker(){
  while(queue.length){
   if(dlRun.cancelled)return;
   if(dlRun.paused){await new Promise(r=>setTimeout(r,400));continue}
   let p=queue.shift();
   try{await fetchPage(p)}catch(e){failed++;queue.push(p);await new Promise(r=>setTimeout(r,1500));if(failed>20){dlRun.paused=true;toast('توقف التحميل، تحقق من الاتصال ثم استكمل');break}}
   dlRun.done++;
   let cached=cachedPages().size,prog=$('dlProg'),st=$('dlStatus');
   if(prog)prog.value=cached;
   if(st)st.textContent='جارٍ التحميل… '+ar(cached)+' / '+ar(604)+' صفحة';
  }}
 await Promise.all([worker(),worker(),worker()]);
 if(dlRun&&!dlRun.cancelled&&!queue.length){dlRun=null;toast('اكتمل تحميل الصفحات ✓');if(mode===14)downloads()}
 else renderDlBtns()}
function pausePages(){if(dlRun){dlRun.paused=true;renderDlBtns();let st=$('dlStatus');if(st)st.textContent='متوقف مؤقتًا، الصفحات المحمّلة محفوظة'}}
function resumePages(){if(dlRun)downloadPages(dlRun.from,dlRun.to)}
function cancelPages(){if(dlRun){dlRun.cancelled=true;dlRun=null;renderDlBtns();let st=$('dlStatus');if(st)st.textContent='أُلغي التحميل، وما تم تحميله باقٍ على جوالك'}}
function downloadJuz(){let j=+$('dlJuz').value;let from=locate(P,J[j]),to=j<30?locate(P,J[j+1])-1:604;downloadPages(from,to)}
async function deletePages(){
 if(!confirm('مسح كل صفحات المصحف المحمّلة من الجوال؟'))return;
 try{await caches.delete('madani-pages-v1')}catch(e){}
 pageCache.clear();set('dlPages',[]);toast('تم مسح الصفحات المحمّلة');downloads()}
/* تلاوة السورة: التحميل الأصلي مع تقدم واستكمال */
let auQueue=[];
function audioDlInfo(){
 let n=+$('dlSura').value,st=$('auStatus'),b=$('auBtns');if(!st)return;
 let saved=D&&D.saved&&D.saved(n),size=D&&D.savedSize?D.savedSize(n):0;
 st.textContent=saved?'محمّلة على جوالك ✓ ('+mb(size/1048576)+') وتعمل دون إنترنت':'غير محمّلة بعد';
 b.innerHTML=saved
  ?`<button class="primary" onclick="playSura(${n})">${icon('play')} استماع</button><button onclick="deleteAudio(${n})">${icon('trash')} حذف</button>`
  :`<button class="primary" onclick="downloadAudio(${n})">${icon('download')} تحميل السورة</button>`;
 if(D&&D.audioSize)D.audioSize(n)}
window.onAudioSize=function(n,bytes){
 let sel=$('dlSura');if(!sel||+sel.value!==n||bytes<=0)return;
 let st=$('auStatus');if(st&&!(D&&D.saved(n)))st.textContent='حجم السورة حوالي '+mb(bytes/1048576)};
window.onAudioDownload=function(n,state,pct){
 let prog=$('auProg'),st=$('auStatus'),b=$('auBtns');
 if(state==='progress'){if(prog){prog.style.display='';prog.value=pct}if(st)st.textContent='جارٍ تحميل سورة '+Q[n-1].name+'… '+ar(pct)+'٪';
  if(b)b.innerHTML=`<button onclick="pauseAudio()">${icon('pause')} إيقاف مؤقت</button><button onclick="cancelAudio(${n})">${icon('x')} إلغاء</button>`}
 else if(state==='done'){if(prog)prog.style.display='none';toast('تم تحميل سورة '+Q[n-1].name+' ✓');
  if(auQueue.length){downloadAudio(auQueue.shift())}else if(mode===14)audioDlInfo()}
 else if(state==='paused'){if(st)st.textContent='متوقف مؤقتًا، اضغط استكمال ليكمل من حيث توقف';
  if(b)b.innerHTML=`<button class="primary" onclick="downloadAudio(${n})">${icon('play')} استكمال</button><button onclick="cancelAudio(${n})">${icon('x')} إلغاء</button>`}
 else if(state==='error'){if(prog)prog.style.display='none';if(st)st.textContent='تعذّر التحميل، تحقق من الاتصال وحاول مجددًا';auQueue=[];if(mode===14)audioDlInfo()}};
function downloadAudio(n){if(D&&D.download)D.download(n);else toast('التحميل غير متاح في هذه النسخة')}
function pauseAudio(){if(D&&D.pauseDownload)D.pauseDownload()}
function cancelAudio(n){auQueue=[];if(D&&D.cancelDownload)D.cancelDownload(n);setTimeout(()=>{if(mode===14)audioDlInfo()},300)}
function deleteAudio(n){if(D)D.remove(n);toast('تم حذف التلاوة المحمّلة');audioDlInfo()}
function downloadAllAudio(){
 if(!confirm('تحميل تلاوة المصحف كاملة صوتيًا حجمها أكثر من ١٫٥ جيجا تقريبًا. متابعة؟'))return;
 auQueue=[];for(let n=1;n<=114;n++)if(!(D&&D.saved(n)))auQueue.push(n);
 if(auQueue.length)downloadAudio(auQueue.shift());else toast('التلاوة كاملة محمّلة ✓')}
/* صوت الآيات لتصحيح التسميع */
function ayahUrl(n,a){let pad=x=>('00'+x).slice(-3);return 'https://everyayah.com/data/Alafasy_128kbps/'+pad(n)+pad(a)+'.mp3'}
async function downloadAyahs(){
 let n=+$('dlSura').value,total=Q[n-1].verses.length,prog=$('ayProg'),st=$('ayStatus');
 let cache;try{cache=await caches.open('ayah-audio-v1')}catch(e){toast('التخزين غير متاح');return}
 if(prog){prog.style.display='';prog.value=0}
 let done=0,queue=Array.from({length:total},(_,i)=>i+1);
 async function worker(){while(queue.length){let a=queue.shift();
  try{if(!(await cache.match(ayahUrl(n,a))))await cache.add(ayahUrl(n,a))}catch(e){}
  done++;if(prog)prog.value=Math.round(done/total*100);
  if(st)st.textContent='جارٍ تحميل آيات '+Q[n-1].name+'… '+ar(done)+' / '+ar(total)}}
 await Promise.all([worker(),worker(),worker()]);
 if(st)st.textContent='آيات '+Q[n-1].name+' محمّلة ✓ وتعمل دون إنترنت في تصحيح التسميع'}
async function deleteAyahs(){try{await caches.delete('ayah-audio-v1')}catch(e){}toast('تم مسح صوت الآيات المحمّل');
 let st=$('ayStatus');if(st)st.textContent=''}

function settings(){
 view(12,`<h2>الإعدادات</h2>
 <section><b>المظهر</b><div class="row"><button onclick="night();settings()">${document.body.classList.contains('dark')?'الوضع النهاري':'الوضع الليلي'}</button><button onclick="resize(2)">تكبير الخط أ+</button><button onclick="resize(-2)">تصغير الخط أ−</button></div></section>
 <section><b>القراءة</b><div class="row"><button onclick="changeSize(0);toast('حجم الصفحة تلقائي')">حجم صفحة تلقائي</button><button onclick="plan()">خطة الختمة</button></div></section>
 <button class="line" onclick="downloads()">التحميلات: المصحف والتلاوة دون إنترنت</button>
 <button class="line" onclick="prayer()">مواقيت الصلاة والقبلة والتنبيهات</button>
 <button class="line" onclick="tools()">أدوات المسلم</button>
 <button class="line" onclick="books()">كتب التفسير والمكتبة</button>
 <section><details><summary>عن المصحف ومصادره</summary><p>مشروع مستقل غير رسمي. صفحات المصحف هي رسم مصحف المدينة النبوية إصدار مجمع الملك فهد لطباعة المصحف الشريف 1441هـ برواية حفص عن عاصم، تُحمَّل الصفحة عند الحاجة وتُحفظ في جهازك، دون أي تعديل على النص. المصدر الرسمي: qurancomplex.gov.sa/mushaf-printing محرك التسميع Golden Quran مفتوح المصدر ويعمل على الجهاز. تُحفظ تفضيلاتك محليًا على جهازك.</p></details></section>`)}
homeScreen()
