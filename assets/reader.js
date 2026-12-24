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
 gear:'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2',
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
 mic:'M12 15a3 3 0 0 1-3-3V6a3 3 0 1 1 6 0v6a3 3 0 0 1-3 3ZM5 11a7 7 0 0 0 14 0M12 18v3'};
const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[k]+'"/></svg>';
const A=[null],starts=[0],notes=get('notes',{}),seen=get('seen',{}),bar=document.querySelector('header');
for(let s of Q){starts.push(A.length);for(let v of s.verses)A.push({...v,n:s.id,key:s.id+':'+v.id})}
const locate=(arr,id)=>{let i=1;while(arr[i+1]<=id)i++;return i};
let pg=1,focus=0,zoom=Math.max(0,+L.zoom||0);
const navs=[['book','القراءة'],['tools','الأدوات'],['dua','الأذكار'],['sound','الاستماع'],['shelf','الكتب']];
let playing=false,repeat=L.repeat==='1',navIdx=0;
function nav(i){navIdx=i;let n=+L.sura||current||1;document.querySelector('nav').innerHTML=`<div class="player"><button class="chev" aria-label="إخفاء الأشرطة" onclick="setChrome(false)">⌃</button><div class="grow plabel"><b>استماع</b><small>${Q[n-1].name}</small></div><button class="pbtn" aria-label="السورة التالية" onclick="playSura(${Math.min(114,n+1)})">${icon('next')}</button><button class="play" aria-label="تشغيل أو إيقاف" onclick="togglePlay()">${icon(playing?'pause':'play')}</button><button class="pbtn" aria-label="السورة السابقة" onclick="playSura(${Math.max(1,n-1)})">${icon('prev')}</button><button class="pbtn ${repeat?'on':''}" aria-label="تكرار السورة" onclick="toggleRepeat()">${icon('repeat')}</button></div><div class="navrow"><button class="browse ${i===0?'on':''}" onclick="go(0)">${icon('book')}تصفح</button>${navs.slice(1).map(([k,t],j)=>`<button aria-label="${t}" class="${i===j+1?'on':''}" onclick="go(${j+1})">${icon(k)}</button>`).join('')}</div>`}
let chromeTimer=0;
function setChrome(show){document.body.classList.toggle('chrome',!!show);clearTimeout(chromeTimer);if(show&&mode===6)chromeTimer=setTimeout(()=>{if(mode===6&&!$('shade'))setChrome(false)},4500)}
function pokeChrome(){if(document.body.classList.contains('chrome'))setChrome(true)}
document.addEventListener('pointerdown',e=>{if(e.target.closest('header,nav,.floatcaps'))pokeChrome()},true);
function go(i){[resume,tools,dhikr,audio,books][i]()}
function closeSheet(){document.body.querySelector('#shade')?.remove();if(window.correctionStop&&mode!==7)correctionStop()}
function back(){if($('shade'))closeSheet();else if(mode===6&&document.body.classList.contains('chrome'))setChrome(false);else if(mode!==6&&mode!==10)homeScreen();else return false;return true}
function night(){L.night=document.body.classList.toggle('dark')?'1':'0'}
function sheet(title,h){closeSheet();document.body.insertAdjacentHTML('beforeend',`<div id="shade" onclick="if(event.target===this)closeSheet()"><div class="sheet"><div class="row"><b class="grow">${title}</b><button onclick="closeSheet()">إغلاق ×</button></div>${h}</div></div>`)}
function nextPrayerText(){try{let i=+L.city||0,[name,x,y]=cities[i];if(i===7)[x,y]=get('coords',[24.714,46.675]);let pt=new adhan.PrayerTimes(new adhan.Coordinates(x,y),new Date(),adhan.CalculationMethod[L.method||'UmmAlQura']()),now=new Date();for(let j=0;j<keys.length;j++)if(pt[keys[j]]>now)return prayers[j]+' '+pt[keys[j]].toLocaleTimeString('ar-EG',{hour:'2-digit',minute:'2-digit'});return 'الفجر غدًا'}catch(e){return ''}}
function prayerCapText(){let t=nextPrayerText();let m=t.match(/^(\S+)\s+(.+)$/);return m?m[1]+' - '+m[2].replace(/\s*(ص|م)$/,''):t}
function headerBar(sub){bar.innerHTML=`<div class="toprow"><button class="circle" aria-label="القائمة" onclick="tools()">${icon('menu')}</button><button class="circle" aria-label="التنبيهات" onclick="notifications()">${icon('bell')}<span class="dot"></span></button><button class="searchcap" onclick="home();setTimeout(()=>$('find')&&$('find').focus(),50)">${icon('search')}بحث</button><button class="circle" aria-label="الإعدادات" onclick="options()">${icon('gear')}</button></div>${sub?`<div class="subcap">${sub}</div>`:''}`}
/* الشريط السفلي متحرك: اسحب المقبض لأعلى لرفعه أو لأسفل لطيّه حتى لا
   يغطي المحتوى أثناء التسميع، واضغط المقبض للطي/الفتح. الموضع محفوظ. */
let navLift=Math.max(0,Math.min(320,+L.navLift||0)),navCollapsed=L.navCollapsed==='1';
function applyNavPos(){const n=document.querySelector('nav');if(!n)return;
 n.style.setProperty('--nav-lift',navLift+'px');
 n.classList.toggle('navcollapsed',navCollapsed&&!!n.querySelector('.homenav'));
 const h=n.querySelector('.navhandle');
 if(h)h.setAttribute('aria-label',navCollapsed?'إظهار الشريط السفلي':'اسحب الشريط لأعلى أو لأسفل، أو اضغط لطيّه')}
function saveNavPos(){L.navLift=navLift;L.navCollapsed=navCollapsed?'1':'0'}
document.addEventListener('pointerdown',e=>{
 const h=e.target.closest&&e.target.closest('.navhandle');if(!h)return;
 const navEl=h.closest('nav');let y0=e.clientY,lift0=navLift,moved=false;
 try{h.setPointerCapture(e.pointerId)}catch(_){}
 const move=ev=>{const dy=ev.clientY-y0;if(Math.abs(dy)>6)moved=true;if(!moved)return;
  ev.preventDefault();
  if(navCollapsed){if(dy<-24){navCollapsed=false;navLift=0}}
  else{navLift=Math.max(0,Math.min(Math.round(innerHeight*.55),lift0-dy));
   if(dy>56&&lift0<=4){navCollapsed=true;navLift=0}}
  applyNavPos()};
 const up=()=>{h.removeEventListener('pointermove',move);h.removeEventListener('pointerup',up);
  h.removeEventListener('pointercancel',up);
  if(!moved)navCollapsed=!navCollapsed; // ضغطة على المقبض: طي/فتح
  if(navCollapsed)navLift=0;
  applyNavPos();saveNavPos()};
 h.addEventListener('pointermove',move);h.addEventListener('pointerup',up);
 h.addEventListener('pointercancel',up)});
function homeNav(i){document.querySelector('nav').innerHTML='<div class="navhandle" role="button" aria-label="اسحب الشريط لأعلى أو لأسفل"><i></i></div><div class="homenav">'+[['home','الرئيسية','homeScreen()'],['mark','العلامات','bookmarks()'],['mic','التسميع','correctionOpen()'],['chart','الإنجازات','achievements()'],['gear','الإعدادات','settings()']].map(([k,t,fn],j)=>`<button class="${i===j?'on':''}" onclick="${fn}">${icon(k)}${t}</button>`).join('')+'</div>';applyNavPos()}
function view(m,h){if(m!==7&&window.correctionStop)correctionStop();closeSheet();document.body.classList.remove('full');document.body.classList.toggle('reading',m===6);document.body.classList.toggle('homemode',m===10);legacyView(m,h);if(m===6)nav(0);else homeNav(({10:0,1:1,7:2,11:3,12:4})[m]??0);headerBar(m===6?`${icon('tools')}<b>${prayerCapText()}</b><span class="subchev">‹</span>`:'');if(m===6)setChrome(false);else{clearTimeout(chromeTimer);document.body.classList.remove('chrome')}}
function notifications(){view(9,`<h2>التنبيهات</h2><div class="hadith"><h3>حديث اليوم</h3><div class="verse">«إنما الأعمال بالنيات، وإنما لكل امرئ ما نوى»</div><span class="src">متفق عليه</span><p>النية أساس قبول العمل، فاستحضر نيتك قبل القراءة والعبادة.</p></div><section><b>الصلاة القادمة</b><p>${nextPrayerText()}</p><button class="primary" onclick="prayer()">مواقيت الصلاة والقبلة</button></section>`)}
function toggleRepeat(){repeat=!repeat;L.repeat=repeat?'1':'0';nav(navIdx);toast(repeat?'تكرار السورة مفعّل':'تكرار السورة متوقف')}
function playSura(n){L.sura=n;playing=true;if(D)D.listen(n);nav(navIdx)}
function togglePlay(){if(!playing){playSura(+L.sura||current||1)}else{playing=false;if(D)D.pause();nav(navIdx)}}
function resume(){let [n,a]=get('last',[1,1]);read(n,a,false)}
function read(n,a=1,show=true){let id=starts[n]+a-1;page(locate(P,id),show?id:0,id)}
function page(p,selected=0,id=0){
 if(p<1||p>604)return;pg=p;focus=selected;let v=A[id||P[p]],s=Q[v.n-1];current=v.n;
 set('last',[v.n,v.id]);seen[p]=1;set('seen',seen);
 let html=`<img class="facsimile" draggable="false" alt="صفحة ${ar(p)} من مصحف المدينة" src="madani/page${String(p).padStart(3,'0')}.png" onload="fit()" onerror="listRead(current,get('last',[1,1])[1]);toast('تعذر فتح الصورة، تم عرض النص')">`;
 if(typeof zones!=='undefined'&&zones[p])for(let [i,x,y,w,h] of zones[p]){let k=A[i].key;html+=`<span role="button" aria-label="${Q[A[i].n-1].name} الآية ${ar(A[i].id)}" data-id="${i}" class="zone ${i===selected?'hit':''} ${notes[k]?'noted':''} ${marks[k]?'flagged':''}" style="left:${100*x/800}%;top:${100*y/1294}%;width:${100*w/800}%;height:${100*h/1294}%"></span>`}
 view(6,`<div class="paper" id="paper"><div id="ink">${html}</div></div><div class="floatcaps"><button class="cap" onclick="home()"><b>${s.name}</b></button><button class="cap pagecap" onclick="jumpPage()"><span>صفحة ${ar(p)}</span><span class="prog"><i style="width:${Math.round(p/604*100)}%"></i></span></button><button class="captool" aria-label="العلامات" onclick="bookmarks()">${icon('star')}</button><button class="captool" aria-label="خيارات القراءة" onclick="options()">${icon('note')}</button></div>`);
 fit();document.fonts&&document.fonts.ready.then(fit);gestures()}
function fit(){
 if(mode!==6)return;const ink=$('ink'),box=$('paper');if(!ink||!box)return;
 const w=box.clientWidth,h=box.clientHeight;if(w<=0||h<=0)return;
 // حالة القراءة: صورة الصفحة وحدها مالئة الشاشة كلها من الطرف للطرف
 // وبطول التليفون، بلا أي أيقونات أو كبسولات فوقها وبلا قصّ أي حرف:
 // اسم السورة والجزء ورقم الصفحة المطبوعة في الصورة نفسها ظاهرة كاملة.
 // نسبة الصفحة (١٫٦٢) أقصر من نسبة الشاشة، فالملء الكامل يمدّدها
 // طوليًا؛ مناطق الآيات نسب مئوية من صندوق الصفحة فتبقى فوق آياتها.
 // في الوضع الأفقي تُحتوى الصفحة كاملة بارتفاع الشاشة وتتوسطها بدل
 // سحقها. وبالتكبير اليدوي تكبر بنسبة الصورة وتُمرَّر بالسحب.
 const img=ink.querySelector('.facsimile');
 const ratio=img&&img.naturalWidth?img.naturalHeight/img.naturalWidth:1294/800;
 const scale=1+Math.max(0,zoom)/12;
 let width,height,marginLeft=0;
 if(zoom>0){width=w*scale;height=width*ratio}
 else if(w>h){height=h;width=h/ratio;marginLeft=(w-width)/2}
 else{width=w;height=h}
 ink.style.width=width+'px';ink.style.height=height+'px';
 ink.style.margin='0 0 0 '+marginLeft+'px';
 box.style.touchAction='none';
 const hit=ink.querySelector('.hit');
 if(hit&&scale>1){box.scrollTop=Math.max(0,hit.offsetTop-h/3);box.scrollLeft=Math.max(0,hit.offsetLeft+hit.offsetWidth/2-w/2)}
 else if(!fit.keepScroll){box.scrollTop=0;box.scrollLeft=0}
 // تحميل مسبق للصفحتين المجاورتين حتى يكون التقليب فوريًا نظيفًا
 for(let q of [pg-1,pg+1])if(q>=1&&q<=604){let im=new Image();im.src='madani/page'+String(q).padStart(3,'0')+'.png'}}
window.addEventListener('resize',()=>{fit.keepScroll=true;fit();fit.keepScroll=false});
function full(){setChrome(!document.body.classList.contains('chrome'))}
function gestures(){let x,y,lx,ly,t,held=false,axis='',b=$('paper');
 b.oncontextmenu=e=>e.preventDefault();
 b.onpointerdown=e=>{x=lx=e.clientX;y=ly=e.clientY;held=false;axis='';let a=e.target.closest('[data-id]');clearTimeout(t);if(a)t=setTimeout(()=>{held=true;verse(+a.dataset.id)},490);try{b.setPointerCapture(e.pointerId)}catch(_){}};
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
 document.querySelectorAll('#ink [data-id]').forEach(el=>el.classList.toggle('hit',+el.dataset.id===i));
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
function tools(){let total=Object.keys(seen).length;view(15,`<h2>أدوات المسلم</h2><section><b>ختمتك · صفحات فتحتها ${ar(total)} من ٦٠٤</b><progress style="width:100%" max="604" value="${total}"></progress></section><div class="tiles toolist">${[['book','الختمة','خطة قراءة يومية','plan()','#f6ecd2','#8a5f16'],['dua','أذكار','الصباح والمساء','dhikr()','#fbf0cd','#9a6d1f'],['clock','مواقيت الصلاة','الأذان والتنبيهات','prayer()','#f4e2ae','#7c4a12'],['compass','القبلة','اتجاه الكعبة','prayer()','#f6e9d8','#96602a'],['chart','حفظ ذكي','خطة حفظ ومراجعة تتكيف معك','hifzPlan()','#efe0ba','#6e4318'],['bead','المسبحة','عدّاد التسبيح','dhikr()','#fdf3d8','#b98a2e'],['mic','تصحيح التلاوة','المصحف يصحّح قراءتك','correctionOpen()','#f0dcab','#5d3714'],['search','البحث','سور وآيات وملاحظات','home()','#f6ecd2','#8a5f16'],['mark','العلامات','صفحاتك المحفوظة','bookmarks()','#f6e9d8','#96602a'],['moon','المظهر الليلي','نهاري / ليلي','night()','#e8dcc0','#4c2c0d']].map(([k,t,d,fn,bg,fg])=>`<button onclick="${fn}"><span class="tic" style="background:${bg};color:${fg}">${icon(k)}</span>${t}<small>${d}</small></button>`).join('')}</div>`)}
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
function settings(){
 view(12,`<h2>الإعدادات</h2>
 <section><b>المظهر</b><div class="row"><button onclick="night();settings()">${document.body.classList.contains('dark')?'الوضع النهاري':'الوضع الليلي'}</button><button onclick="resize(2)">تكبير الخط أ+</button><button onclick="resize(-2)">تصغير الخط أ−</button></div></section>
 <section><b>القراءة</b><div class="row"><button onclick="changeSize(0);toast('حجم الصفحة تلقائي')">حجم صفحة تلقائي</button><button onclick="plan()">خطة الختمة</button></div></section>
 <button class="line" onclick="prayer()">مواقيت الصلاة والقبلة والتنبيهات</button>
 <button class="line" onclick="tools()">أدوات المسلم</button>
 <button class="line" onclick="books()">كتب التفسير والمكتبة</button>
 <section><details><summary>عن المصحف ومصادره</summary><p>مشروع مستقل غير رسمي. صفحات المصحف هي نفس صفحات مصحف العطا مديا (تواصل)، مصحف المدينة النبوية برواية حفص، وليست النسخة الرقمية الرسمية لمجمع الملك فهد مباشرة. محرك التسميع Golden Quran مفتوح المصدر ويعمل على الجهاز. تُحفظ تفضيلاتك محليًا على جهازك.</p></details></section>`)}
homeScreen()
