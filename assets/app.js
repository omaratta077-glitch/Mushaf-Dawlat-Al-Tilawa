const L=localStorage,$=id=>document.getElementById(id),root=$('content'),D=window.Device;
const ar=n=>Number(n).toLocaleString('ar-EG',{useGrouping:false}),get=(k,d)=>JSON.parse(L.getItem(k)||JSON.stringify(d)),set=(k,v)=>L.setItem(k,JSON.stringify(v));
let mode=0,timer,current=1,observer,marks=get('marks',{}),tracks=get('tracks',{}),size=+L.size||29;
if(L.night==='1')document.body.classList.add('dark');
function toast(s){$('toast').textContent=s;$('toast').style.display='block';clearTimeout(timer);timer=setTimeout(()=>$('toast').style.display='none',2400)}
function resize(d){L.size=size=Math.max(21,Math.min(44,size+d));document.body.style.setProperty('--size',size+'px')}
resize(0);
const tabs=['المصحف','العلامات','التلاوات','الصلاة','الأذكار'],icons=['▤','☆','▷','◷','۞'];
function legacyView(m,h){if(observer)observer.disconnect();mode=m;root.innerHTML=h;document.querySelector('nav').innerHTML=tabs.map((t,i)=>`<button class="${(m===5?0:m)===i?'on':''}" onclick="go(${i})"><i>${icons[i]}</i>${t}</button>`).join('');scrollTo(0,0)}
function oldGo(i){[home,bookmarks,audio,prayer,dhikr][i]()}
function oldBack(){if(mode||$('find')?.value){home();return true}return false}
const norm=s=>s.replace(/[أإآٱ]/g,'ا').replace(/[ى]/g,'ي').replace(/[ـ\u064b-\u065f\u0670\u06d6-\u06ed]/g,'').replace(/\s+/g,' ').trim();
const idx=Q.map(s=>s.verses.map(v=>norm(v.text)));
let searchTab=0;
function home(){
 let [n,a]=get('last',[1,1]),recent=get('recent',[]);
 view(0,`<section class="hero"><small>${L.last?'متابعة القراءة':'بداية القراءة'}</small><h2>سورة ${Q[n-1].name} · آية ${ar(a)}</h2><button onclick="read(${n},${a})">${L.last?'متابعة':'اقرأ الآن'}　←</button></section>
 <div class="bigsearch"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 10A7 7 0 1 1 3 10A7 7 0 1 1 17 10M15 15L21 21"/></svg><input id="find" type="search" placeholder="ابحث باسم السورة أو بكلمات من الآية" oninput="search(this.value)" onchange="saveRecent(this.value)"></div>
 <div class="chips">${['الكل','السورة','نص القرآن','ملاحظاتي'].map((t,i)=>`<button class="${searchTab===i?'on':''}" onclick="searchTab=${i};home();$('find').value=L.q||'';search(L.q||'')">${t}</button>`).join('')}</div>
 ${recent.length?`<h3>عمليات بحث أخيرة</h3><div class="chips">${recent.map(r=>`<button onclick="$('find').value='${r.replace(/'/g,'')}';search('${r.replace(/'/g,'')}')">${r}</button>`).join('')}</div>`:''}
 <div id="results"></div>
 <h3>كتب التفسير</h3>${[['التفسير الميسّر','مجمع الملك فهد · دون إنترنت','#7a4a21',0],['ترجمة المعاني الإنجليزية','Sahih International','#3a5f8a',1]].map(([t,d,c,i])=>`<button class="bookcard" onclick="volume(${i},${+L['vol'+i]||1})"><span class="bookcover" style="background:linear-gradient(160deg,${c},#3d2c17)">۞</span><span class="grow"><b>${t}</b><small style="display:block">${d}</small></span>‹</button>`).join('')}`);search('')}
function saveRecent(q){q=q.trim();if(!q)return;let r=get('recent',[]).filter(x=>x!==q);r.unshift(q);set('recent',r.slice(0,6))}
function link(n,a,txt){return `<button class="line" onclick="read(${n},${a})"><span class="badge">${ar(n)}</span><div class="grow"><b>${Q[n-1].name}</b>　<small>${txt?'آية '+ar(a):ar(Q[n-1].verses.length)+' آية'}</small>${txt?'<div>'+txt+'</div>':''}</div>‹</button>`}
function search(q,limit=40){L.q=q;let k=norm(q),h='',count=0;
 if(searchTab===3){for(let key in (typeof notes!=='undefined'?notes:{})){let [n,a]=key.split(':').map(Number);if(!k||norm(notes[key]).includes(k))h+=link(n,a,notes[key])}
  $('results').innerHTML='<h3>ملاحظاتي</h3>'+(h||'<section>لا ملاحظات مطابقة. اضغط مطولًا على آية لإضافة ملاحظة.</section>');return}
 if(searchTab!==2)for(let s of Q)if(norm(s.name).includes(k)||String(s.id)===k)h+=link(s.id,1);
 if(k&&searchTab!==1)Q.forEach((s,i)=>idx[i].forEach((v,j)=>{if(v.includes(k)&&++count<=limit)h+=link(i+1,j+1,s.verses[j].text)}));
 $('results').innerHTML=(k?'<small>النتائج المطابقة　'+ar(count)+'</small>':'<h3>فهرس السور　<small>١١٤ سورة</small></h3>')+h+(count>limit?`<button onclick="search($('find').value,${limit+40})">عرض المزيد</button>`:'')}
function listRead(n,a=1){
 const s=Q[n-1];current=n;set('last',[n,a]);
 view(5,`<div class="row bar"><button onclick="home()">الفهرس</button><b>${s.name}</b><button onclick="resize(2)">أ+</button><button onclick="resize(-2)">أ−</button><button onclick="audio(${n})">▷</button></div>
 <select aria-label="انتقل إلى آية" onchange="jump(+this.value)" id="jump">${s.verses.map(v=>`<option value="${v.id}">الآية ${ar(v.id)}</option>`).join('')}</select>
 ${n===1||n===9?'':'<div class="verse center">'+Q[0].verses[0].text+'</div>'}
 ${s.verses.map(v=>`<section id="v${v.id}" data-a="${v.id}"><div class="row"><small>آية ${ar(v.id)}</small><button id="b${v.id}" onclick="mark(${v.id})">${marks[n+':'+v.id]?'★ محفوظة':'☆ حفظ'}</button></div><div class="verse">${v.text}</div><details><summary>التفسير الميسّر</summary>${v.tafsir} ${v.notes||''}<br><small>QuranEnc.com · V1.0.1</small></details><details><summary>الترجمة الإنجليزية</summary><p class="english" dir="ltr">${v.translation}</p></details></section>`).join('')}
 <div class="row" style="margin-bottom:55vh">${n>1?`<button onclick="read(${n-1})">السورة السابقة</button>`:''}${n<114?`<button class="primary" onclick="read(${n+1})">السورة التالية</button>`:''}</div>`);
 jump(a);document.fonts&&document.fonts.ready.then(()=>{if(mode===5&&current===n)jump(a)});
 observer=new IntersectionObserver(entries=>{if(mode!==5||current!==n)return;for(let e of entries)if(e.isIntersecting){let v=+e.target.dataset.a;set('last',[n,v]);$('jump').value=v}},{rootMargin:'-135px 0px -'+Math.max(0,innerHeight-205)+'px 0px'});
 root.querySelectorAll('section').forEach(el=>observer.observe(el))}
function jump(a){$('jump').value=a;scrollTo(0,$('v'+a).offsetTop-130);set('last',[current,a])}
function mark(a){let k=current+':'+a;if(marks[k])delete marks[k];else marks[k]=true;set('marks',marks);$('b'+a).textContent=marks[k]?'★ محفوظة':'☆ حفظ'}
function bookmarks(){view(1,chips+'<h2>علامات القراءة</h2>'+(Object.keys(marks).map(k=>{let [n,a]=k.split(':').map(Number);return link(n,a,Q[n-1].verses[a-1].text)}).join('')||'<section>اضغط ☆ حفظ عند أي آية للعودة إليها هنا.</section>'))}
function audio(n=+L.sura||1){L.sura=n;
 view(2,`<h2>مكتبة التلاوات</h2><section><b>مشاري راشد العفاسي</b><p>من MP3Quran · يتطلب البث اتصالًا بالإنترنت</p><select id="sura" onchange="audio(+this.value)">${Q.map(s=>`<option value="${s.id}" ${n===s.id?'selected':''}>${s.name}</option>`).join('')}</select><div class="row"><button class="primary" onclick="D.listen(${n});statusText('جارٍ التحضير')">▷ تشغيل</button><button id="save"></button></div></section>
 <section><b id="state">التحكم في الصوت</b><div class="row"><button onclick="D.pause()">توقيف مؤقت / متابعة</button><button onclick="D.end();statusText('توقف الصوت')">إيقاف</button></div></section>
 <section><h3>قرّاء دولة التلاوة</h3><p>مكتبتك الشخصية للتسجيلات المسموح لك باستخدامها. اختر ملفًا من جهازك.</p><button onclick="D.pick(1)">＋ إضافة تسجيل</button><div id="tracks"></div></section>`);
 refreshSaved();for(let id in tracks){let b=document.createElement('button');b.className='line';b.textContent='▷ '+tracks[id];b.onclick=()=>D.track(+id);$('tracks').appendChild(b)}}
function addTrack(id){tracks[id]=prompt('اسم القارئ أو التسجيل')||'تسجيل '+ar(id);set('tracks',tracks);audio()}
function statusText(s){if($('state'))$('state').textContent=s}
function refreshSaved(){if(mode!==2)return;let n=+L.sura,b=$('save'),saved=D&&D.saved(n);b.textContent=saved?'حذف التنزيل':'↓ تنزيل';b.onclick=()=>{if(saved){D.remove(n);refreshSaved()}else{D.download(n);toast('بدأ التحميل')}}}
const cities=[['الرياض',24.714,46.675],['مكة المكرمة',21.4225,39.8262],['جدة',21.54,39.17],['المدينة المنورة',24.47,39.61],['الدمام',26.42,50.09],['القاهرة',30.044,31.236],['الإسكندرية',31.2,29.92],['موقع مخصص',0,0]];
const prayers=['الفجر','الشروق','الظهر','العصر','المغرب','العشاء'],keys=['fajr','sunrise','dhuhr','asr','maghrib','isha'];
function prayer(){
 let i=+L.city||0,[name,x,y]=cities[i];if(i===7)[x,y]=get('coords',[24.714,46.675]);
 let coords=new adhan.Coordinates(x,y),method=L.method||'UmmAlQura',params=adhan.CalculationMethod[method](),today=new Date(),pt=new adhan.PrayerTimes(coords,today,params),q=adhan.Qibla(coords);
 view(3,`<h2>مواقيت الصلاة</h2><small>${today.toLocaleDateString('ar-EG')} · بتوقيت الهاتف</small>
 <select onchange="L.city=this.value;L.method=[5,6].includes(+this.value)?'Egyptian':'UmmAlQura';prayer()">${cities.map((c,j)=>`<option value="${j}" ${i===j?'selected':''}>${c[0]}</option>`).join('')}</select>
 ${i===7?`<label>خط العرض<input id="lat" type="number" value="${x}"></label><label>خط الطول<input id="lng" type="number" value="${y}"></label><button onclick="updateCoords()">تطبيق</button>`:''}
 <select onchange="L.method=this.value;prayer()">${Object.entries({UmmAlQura:'أم القرى',Egyptian:'الهيئة المصرية',MuslimWorldLeague:'رابطة العالم الإسلامي'}).map(([k,v])=>`<option value="${k}" ${k===method?'selected':''}>${v}</option>`).join('')}</select>
 <section class="hero"><small>اتجاه القبلة من الشمال الحقيقي مع عقارب الساعة</small><h2>${i===1?'باتجاه الكعبة مباشرة':ar(Math.round(q)%360)+'°　<span style="display:inline-block;transform:rotate('+q+'deg)">↑</span>'}</h2><small>وجّه أعلى الهاتف للشمال أولًا. السهم ثابت.</small></section>
 ${keys.map((k,j)=>`<div class="line"><b class="grow">${prayers[j]}</b>${pt[k].toLocaleTimeString('ar-EG',{hour:'2-digit',minute:'2-digit'})}</div>`).join('')}
 <p>مواقيت حسابية تقريبية. اختر موقعك المحلي وتحقّق من توقيت الهاتف والتقويم المحلي، خاصة في رمضان.</p>
 <section><h3>تنبيهات الصلاة</h3><button onclick="D.pick(2)">اختيار صوت أذان من الجهاز</button><p>يُستخدم صوت الإشعار الافتراضي حتى تختار ملفًا. اسمح بالإشعارات. قد يؤخر النظام التنبيه أو يختصر الصوت.</p>
 <button class="primary" onclick="L.alerts=L.alerts==='1'?'0':'1';prayer()">${L.alerts==='1'?'إلغاء التنبيهات':'تفعيل التنبيهات'}</button><p>تُجدول لمدة ٣٠ يومًا عند فتح هذه الصفحة. افتحها مجددًا بعد إعادة تشغيل الهاتف.</p></section>`);
 if(D){let times=[];if(L.alerts==='1')for(let j=0;j<30;j++){let d=new Date();d.setDate(d.getDate()+j);let p=new adhan.PrayerTimes(coords,d,params);keys.forEach((k,b)=>{if(b!==1&&p[k]>today)times.push([+p[k],prayers[b]])})}D.schedule(JSON.stringify(times))}}
function updateCoords(){let x=parseFloat($('lat').value),y=parseFloat($('lng').value);if(!(Math.abs(x)<89&&Math.abs(y)<=180))return toast('راجع الإحداثيات');set('coords',[x,y]);prayer()}
function dhikr(){view(4,`<h2>الأذكار والسبحة</h2><section class="center"><select onchange="L.z=this.selectedIndex;dhikr()">${['سبحان الله','الحمد لله','الله أكبر','لا إله إلا الله','أستغفر الله','سبحان الله وبحمده','اللهم صل وسلم على نبينا محمد'].map((s,i)=>`<option ${i===(+L.z||0)?'selected':''}>${s}</option>`).join('')}</select><button id="bead" class="primary" onclick="count(1)"></button><div><button onclick="count(0)">تصفير العداد</button></div></section>
 <section><h3>من أذكار الصباح والمساء</h3><p>سبحان الله وبحمده · مائة مرة</p><p>رضيت بالله ربًّا، وبالإسلام دينًا، وبمحمد ﷺ نبيًّا · ثلاث مرات</p><p>سور الإخلاص والفلق والناس · ثلاث مرات</p>${[112,113,114].map(n=>link(n,1)).join('')}</section>
 <section><details><summary>عن المصحف ومصادره</summary>
 <p>مشروع مستقل غير رسمي. صفحات المصحف هي رسم مصحف المدينة النبوية إصدار مجمع الملك فهد لطباعة المصحف الشريف 1441هـ برواية حفص عن عاصم، تُحمَّل الصفحة الواحدة عند الحاجة بصيغة خفيفة وتُحفظ في جهازك، دون أي تعديل أو قص أو إعادة ترتيب للنص. المصدر الرسمي للمجمع: qurancomplex.gov.sa/mushaf-printing</p><p>Tasmee model by Golden Quran (https://github.com/Golden-Quran/tasmee-engine), CC BY-SA 4.0. محرك التسميع مفتوح المصدر (Unlicense) ويعمل على الجهاز دون إنترنت، والتعرف الصوتي العام احتياطي عند غيابه.</p><p>النص والترجمة الإنجليزية من risan/quran-json 3.1.2 بترخيص CC BY-SA 4.0. جُمعت الحقول دون إعادة صياغة النص.</p><p>التفسير الميسّر، مجمع الملك فهد، موسوعة القرآن الكريم QuranEnc.com · V1.0.1. أرسل ملاحظات التفسير للمصدر.</p><p>خط Amiri Quran · OFL. الحسابات بواسطة Adhan JS · MIT. الصوت من MP3Quran عند الطلب. تُحفظ تفضيلاتك محليًا.</p></details></section>`);count(-1)}
function count(d){let k='z'+(+L.z||0);L[k]=d===0?0:(+L[k]||0)+(d>0?1:0);$('bead').textContent=ar(L[k])}
