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
 next:'M6 5l8 7-8 7V5ZM18 5v14',
 prev:'M18 5l-8 7 8 7V5ZM6 5v14',
 repeat:'M17 2l4 4-4 4M21 6H8a4 4 0 0 0-4 4v1M7 22l-4-4 4-4M3 18h13a4 4 0 0 0 4-4v-1',
 compass:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM15 9l-2 6-4-2 2-6Z',
 bead:'M12 21a8 8 0 1 1 8-8M12 3v3M20 13h-3',
 mic:'M12 15a3 3 0 0 1-3-3V6a3 3 0 1 1 6 0v6a3 3 0 0 1-3 3ZM5 11a7 7 0 0 0 14 0M12 18v3'};
const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[k]+'"/></svg>';
const A=[null],starts=[0],notes=get('notes',{}),seen=get('seen',{}),bar=document.querySelector('header');
for(let s of Q){starts.push(A.length);for(let v of s.verses)A.push({...v,n:s.id,key:s.id+':'+v.id})}
const locate=(arr,id)=>{let i=1;while(arr[i+1]<=id)i++;return i};
let pg=1,focus=0,zoom=Math.max(0,+L.zoom||0);
const navs=[['book','القراءة'],['tools','الأدوات'],['dua','الأذكار'],['sound','الاستماع'],['shelf','الكتب']];
let playing=false,repeat=L.repeat==='1';
function nav(i){let n=+L.sura||current||1;document.querySelector('nav').innerHTML=`<div class="player"><button class="pbtn ${repeat?'on':''}" aria-label="تكرار السورة" onclick="toggleRepeat()">${icon('repeat')}</button><button class="pbtn" aria-label="السورة السابقة" onclick="playSura(${Math.max(1,n-1)})">${icon('prev')}</button><button class="play" aria-label="تشغيل أو إيقاف" onclick="togglePlay()">${icon('play')}</button><button class="pbtn" aria-label="السورة التالية" onclick="playSura(${Math.min(114,n+1)})">${icon('next')}</button><div class="grow"><b>سورة ${Q[n-1].name}</b><small>مشاري راشد العفاسي · استماع</small></div></div><div class="navrow">${navs.map(([k,t],j)=>`<button class="${i===j?'on':''}" onclick="go(${j})">${icon(k)}${t}</button>`).join('')}</div>`}
function playSura(n){L.sura=n;playing=true;if(D)D.listen(n);nav(mode===2?3:0)}
function togglePlay(){if(playing){playing=false;if(D)D.pause()}else playSura(+L.sura||current||1)}
function toggleRepeat(){repeat=!repeat;L.repeat=repeat?'1':'0';toast(repeat?'التكرار مفعّل':'التكرار متوقف');nav(0)}
function go(i){[resume,tools,dhikr,audio,books][i]()}
function closeSheet(){document.body.querySelector('#shade')?.remove()}
function back(){if($('shade'))closeSheet();else if(document.body.classList.contains('full'))full();else if(mode!==6)resume();else return false;return true}
function view(m,h){
 if(window.correctionStop)correctionStop();
 closeSheet();document.body.classList.remove('full');document.body.classList.toggle('reading',m===6);
 legacyView(m,h);nav(({2:3,3:1,4:2,7:1,8:4,9:1})[m]||0);
 topbar()}
function night(){L.night=document.body.classList.toggle('dark')?'1':'0'}
function sheet(title,h){closeSheet();document.body.insertAdjacentHTML('beforeend',`<div id="shade" onclick="if(event.target===this)closeSheet()"><div class="sheet"><div class="row"><b>${title}</b><button class="bare" onclick="closeSheet()">إغلاق ×</button></div>${h}</div></div>`)}
function nextPrayer(){try{let i=+L.city||0,[,x,y]=cities[i];if(i===7)[x,y]=get('coords',[24.714,46.675]);let pt=new adhan.PrayerTimes(new adhan.Coordinates(x,y),new Date(),adhan.CalculationMethod[L.method||'UmmAlQura']()),now=new Date();for(let j=0;j<6;j++){if(j!==1&&pt[keys[j]]>now)return prayers[j]+' '+pt[keys[j]].toLocaleTimeString('ar-EG',{hour:'2-digit',minute:'2-digit'})}return 'الفجر غدًا'}catch(e){return ''}}
function topbar(sub){bar.innerHTML=`<div class="toprow"><button class="circle" aria-label="الإعدادات والأدوات" onclick="tools()">${icon('gear')}</button><button class="searchcap" onclick="home();setTimeout(()=>$('find')&&$('find').focus(),60)">${icon('search')}ابحث في المصحف…</button><button class="circle" aria-label="التنبيهات" onclick="notifications()">${icon('bell')}<span class="dot"></span></button><button class="circle" aria-label="القائمة" onclick="tools()">${icon('menu')}</button></div>${sub?`<div class="subcap">${sub}</div>`:''}`}
function notifications(){view(9,`<h2>التنبيهات</h2><div class="hadith"><h3>۞ حديث اليوم</h3><div class="verse">«إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ، وَإِنَّمَا لِكُلِّ امْرِئٍ مَا نَوَى»</div><span class="src">متفق عليه · البخاري ومسلم</span><p><b>الشرح:</b> قيمة العمل عند الله تكون على قدر نية صاحبه وإخلاصه؛ فاجعل نيتك في تلاوتك وقراءتك خالصة لله، تنل أجر العمل كاملًا.</p></div><section><b>الصلاة القادمة</b><p>${nextPrayer()}</p><button class="primary" onclick="prayer()">مواقيت الصلاة والقبلة</button></section>`)}
function resume(){let [n,a]=get('last',[1,1]);read(n,a,false)}
function read(n,a=1,show=true){let id=starts[n]+a-1;page(locate(P,id),show?id:0,id)}
function page(p,selected=0,id=0){
 if(p<1||p>604)return;pg=p;focus=selected;let v=A[id||P[p]],s=Q[v.n-1];current=v.n;
 set('last',[v.n,v.id]);seen[p]=1;set('seen',seen);
 let html=`<img class="facsimile" draggable="false" alt="صفحة ${ar(p)} من مصحف المدينة" src="madani/page${String(p).padStart(3,'0')}.png" onerror="listRead(current,get('last',[1,1])[1]);toast('تعذر فتح الصورة، تم عرض النص')">`;
 for(let [i,x,y,w,h] of zones[p]){
  let k=A[i].key;
  html+=`<span role="button" aria-label="${Q[A[i].n-1].name} الآية ${ar(A[i].id)}" data-id="${i}" class="zone ${i===selected?'hit':''} ${notes[k]?'noted':''} ${marks[k]?'flagged':''}" style="left:${100*x/800}%;top:${100*y/1294}%;width:${100*w/800}%;height:${100*h/1294}%"></span>`
 }
 view(6,`<div class="paper" id="paper"><div id="ink">${html}</div></div>
 <div class="floatcaps"><button class="cap" onclick="home()"><b>${s.name}</b></button><button class="cap" onclick="jumpPage()">صفحة <b>${ar(p)}</b><span class="prog"><i style="width:${Math.round(p/604*100)}%"></i></span></button><button class="captool" aria-label="العلامات" onclick="bookmarks()">${icon('mark')}</button><button class="captool" aria-label="خيارات القراءة" onclick="options()">${icon('tools')}</button><button class="pagearrow" aria-label="الصفحة التالية" onclick="page(pg+1)">${ar(p)} ‹</button></div>`);
 topbar(`<span>الصلاة القادمة <b>${nextPrayer()}</b></span><span>·</span><span>الجزء <b>${ar(locate(J,P[p]))}</b></span>`);
 fit();document.fonts.ready.then(fit);gestures()}
function fit(){
 if(mode!==6)return;
 const ink=$('ink'),box=$('paper'),w=box.clientWidth-4,h=box.clientHeight-4;
 const scale=1+Math.max(0,zoom)/12;
 const width=Math.min(w,h*800/1294)*scale;
 ink.style.width=width+'px';ink.style.height=width*1294/800+'px';
 ink.style.margin=Math.max(0,(h-width*1294/800)/2)+'px auto 0';
 box.style.touchAction=scale>1?'pan-x pan-y':'pan-y';
 const hit=ink.querySelector('.hit');
 box.scrollTop=hit?Math.max(0,hit.offsetTop-h/3):0;
 box.scrollLeft=0;
 if(hit&&scale>1)box.scrollLeft=hit.offsetLeft+hit.offsetWidth/2-width+w/2;
}
window.addEventListener('resize',fit);
function full(){document.body.classList.toggle('full');fit()}
function gestures(){let x,y,t,held=false,b=$('paper');
 b.oncontextmenu=e=>e.preventDefault();
 b.onpointerdown=e=>{x=e.clientX;y=e.clientY;held=false;let a=e.target.closest('[data-id]');clearTimeout(t);if(a)t=setTimeout(()=>{held=true;verse(+a.dataset.id)},490)};
 b.onpointermove=e=>{if(Math.abs(e.clientX-x)+Math.abs(e.clientY-y)>12)clearTimeout(t)};
 b.onpointercancel=()=>{held=true;clearTimeout(t)};
 b.onpointerup=e=>{clearTimeout(t);if(held)return;let dx=e.clientX-x,dy=e.clientY-y;
 if(zoom<=0&&Math.abs(dx)>48&&Math.abs(dx)>Math.abs(dy)*1.4)page(pg+(dx>0?1:-1));else if(Math.abs(dx)+Math.abs(dy)<10)full()};
}
function verse(i){let v=A[i];set('last',[v.n,v.id]);focus=i;
 document.querySelectorAll('#ink [data-id]').forEach(el=>el.classList.toggle('hit',+el.dataset.id===i));
 sheet(Q[v.n-1].name+' · آية '+ar(v.id),`<div class="row"><button onclick="toggleMark()">${marks[v.key]?'★ إزالة العلامة':'☆ علامة'}</button><button onclick="transfer(false)">نسخ</button><button onclick="transfer(true)">مشاركة</button><button onclick="audio(${v.n})">سماع السورة</button></div><details open><summary>التفسير الميسّر</summary>${v.tafsir} ${v.notes||''}<br><small>QuranEnc.com · V1.0.1</small></details><details><summary>الترجمة الإنجليزية</summary><p dir="ltr">${v.translation}</p></details><textarea id="note" placeholder="ملاحظتي على الآية"></textarea><button onclick="saveNote()">حفظ الملاحظة</button>`);$('note').value=notes[v.key]||''}
function toggleMark(){let k=A[focus].key;if(marks[k])delete marks[k];else marks[k]=true;set('marks',marks);page(pg,focus,focus)}
function saveNote(){let k=A[focus].key,val=$('note').value.trim();if(val)notes[k]=val;else delete notes[k];set('notes',notes);page(pg,focus,focus);toast('تم الحفظ')}
function transfer(share){let v=A[focus],str=v.text+' ['+Q[v.n-1].name+' '+ar(v.id)+']';if(D)share?D.share(str):D.copy(str)}
function jumpPage(){sheet('الانتقال إلى صفحة','<input id="number" type="number" min="1" max="604" value="'+pg+'"><button class="primary" onclick="enterPage()">انتقال</button>')}
function enterPage(){let p=+$('number').value;if(Number.isInteger(p)&&p>=1&&p<=604)page(p);else toast('اختر صفحة من ١ إلى ٦٠٤')}
function options(){sheet('خيارات القراءة',`<div class="row"><button onclick="changeSize(2)">تكبير +</button><button onclick="changeSize(-2)">تصغير −</button><button onclick="changeSize(0)">تلقائي</button></div><div class="row"><button onclick="night()">نهاري / ليلي</button><button onclick="listRead(current,get('last',[1,1])[1])">عرض الآيات</button></div><button class="line" onclick="audio(current)">استماع لسورة ${Q[current-1].name}</button><button class="line" onclick="jumpPage()">الانتقال إلى صفحة</button><p>عند التكبير اسحب لتحريك الصورة واستخدم الأسهم لتغيير الصفحة. بالحجم التلقائي اسحب يمينًا للتقدّم ويسارًا للرجوع. المس الصفحة لإخفاء الأشرطة، واضغط مطوّلًا على آية لتفسيرها أو حفظها ومشاركتها.</p>`)}
function changeSize(d){L.zoom=zoom=d?Math.max(0,Math.min(24,zoom+d)):0;fit()}
const chips='<div class="chips"><button onclick="home()">السور</button><button onclick="parts()">الأجزاء</button><button onclick="bookmarks()">العلامات</button><button onclick="jumpPage()">صفحة</button></div>';
function parts(){view(0,chips+J.slice(1,31).map((id,i)=>`<button class="line" onclick="read(${A[id].n},${A[id].id})"><b class="grow">الجزء ${ar(i+1)}</b>${Q[A[id].n-1].name} · ص ${ar(locate(P,id))}</button>`).join(''))}
function tools(){let total=Object.keys(seen).length;view(7,`<h2>أدوات المسلم</h2><section><b>ختمتك · صفحات فتحتها ${ar(total)} من ٦٠٤</b><progress style="width:100%" max="604" value="${total}"></progress></section><div class="tiles">${[['book','الختمة','خطة قراءة يومية','plan()','#f6ecd2','#8a5a1d'],['dua','أذكار','الصباح والمساء','dhikr()','#e7f0e4','#4a7a3a'],['clock','مواقيت الصلاة','الأذان والتنبيهات','prayer()','#e4ecf6','#3a5f8a'],['compass','القبلة','اتجاه الكعبة','prayer()','#f6e4e4','#9a4a3a'],['list','عاداتي','متابعة الختمة','plan()','#efe6f6','#6a4a9a'],['bead','المسبحة','عدّاد التسبيح','dhikr()','#fdf3d8','#b8862f'],['mic','تصحيح التلاوة','المصحف يصحّح قراءتك','correctionOpen()','#e4f6f0','#2a7a6a'],['search','البحث','سور وآيات وملاحظات','home()','#f6ecd2','#8a5a1d'],['mark','العلامات','صفحاتك المحفوظة','bookmarks()','#f6e9d8','#96602a'],['moon','المظهر الليلي','نهاري / ليلي','night()','#e8e8f0','#4a4a7a']].map(([k,t,d,fn,bg,fg])=>`<button onclick="${fn}"><span class="tic" style="background:${bg};color:${fg}">${icon(k)}</span>${t}<small>${d}</small></button>`).join('')}</div>`)}
function myNotes(){view(9,'<h2>ملاحظاتي</h2>');for(let key in notes){let [n,a]=key.split(':').map(Number),b=document.createElement('button');b.className='line';b.textContent=Q[n-1].name+' · '+ar(a)+' — '+notes[key];b.onclick=()=>{read(n,a);verse(starts[n]+a-1)};root.append(b)}if(!Object.keys(notes).length)root.insertAdjacentHTML('beforeend','<p>اضغط مطولًا على آية لإضافة ملاحظة.</p>')}
function plan(){let days=+L.days||30;view(9,`<h2>خطة الختمة</h2><select onchange="L.days=this.value;plan()">${[7,10,15,20,30,60].map(d=>`<option value="${d}" ${d===days?'selected':''}>${ar(d)} يومًا</option>`).join('')}</select>`+Array.from({length:days},(_,i)=>`<button class="line" onclick="page(${1+Math.floor(i*604/days)})">اليوم ${ar(i+1)}　·　ص ${ar(1+Math.floor(i*604/days))} إلى ${ar(Math.floor((i+1)*604/days))}</button>`).join(''))}
function books(){view(8,'<h2>كتب التفسير والمكتبة</h2><p>التفسير والترجمة متاحان دون إنترنت</p>'+[['التفسير الميسّر','مجمع الملك فهد · QuranEnc.com','#7a4a21'],['ترجمة المعاني الإنجليزية','Sahih International','#3a5f8a']].map(([t,d,c],i)=>`<button class="bookcard" onclick="volume(${i},${+L['vol'+i]||1})"><span class="bookcover" style="background:linear-gradient(160deg,${c},#3d2c17)">۞</span><span class="grow"><b>${t}</b><small style="display:block">${d}</small></span>‹</button>`).join(''))}
function volume(i,n){L['vol'+i]=n;view(8,'<button onclick="books()">‹ المكتبة</button><select onchange="volume('+i+',+this.value)">'+Q.map(s=>`<option value="${s.id}" ${s.id===n?'selected':''}>${s.name}</option>`).join('')+'</select><small>'+(i?'Sahih International':'التفسير الميسّر · QuranEnc.com V1.0.1')+'</small>'+Q[n-1].verses.map(v=>`<section><button onclick="read(${n},${v.id})">الآية ${ar(v.id)}</button><div class="verse">${v.text}</div><div dir="${i?'ltr':'rtl'}">${i?v.translation:v.tafsir+' '+(v.notes||'')}</div></section>`).join(''))}
resume()
