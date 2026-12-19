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
 mic:'M12 15a3 3 0 0 1-3-3V6a3 3 0 1 1 6 0v6a3 3 0 0 1-3 3ZM5 11a7 7 0 0 0 14 0M12 18v3'};
const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[k]+'"/></svg>';
const A=[null],starts=[0],notes=get('notes',{}),seen=get('seen',{}),bar=document.querySelector('header');
for(let s of Q){starts.push(A.length);for(let v of s.verses)A.push({...v,n:s.id,key:s.id+':'+v.id})}
const locate=(arr,id)=>{let i=1;while(arr[i+1]<=id)i++;return i};
let pg=1,focus=0,zoom=Math.max(0,+L.zoom||0);
const navs=[['book','القراءة'],['tools','الأدوات'],['dua','الأذكار'],['sound','الاستماع'],['shelf','الكتب']];
function nav(i){document.querySelector('nav').innerHTML=navs.map(([k,t],j)=>`<button class="${i===j?'on':''}" onclick="go(${j})">${icon(k)}${t}</button>`).join('')}
function go(i){[resume,tools,dhikr,audio,books][i]()}
function closeSheet(){document.body.querySelector('#shade')?.remove()}
function back(){if($('shade'))closeSheet();else if(document.body.classList.contains('full'))full();else if(mode!==6)resume();else return false;return true}
function view(m,h){
 if(window.correctionStop)correctionStop();
 closeSheet();document.body.classList.remove('full');document.body.classList.toggle('reading',m===6);
 legacyView(m,h);nav(({2:3,3:1,4:2,7:1,8:4,9:1})[m]||0);
 bar.innerHTML=`<button onclick="resume()" aria-label="القراءة">${icon('book')}</button><b>مصحف دولة التلاوة</b><button onclick="night()" aria-label="الوضع الليلي">${icon('moon')}</button>`}
function night(){L.night=document.body.classList.toggle('dark')?'1':'0'}
function sheet(title,h){closeSheet();document.body.insertAdjacentHTML('beforeend',`<div id="shade" onclick="if(event.target===this)closeSheet()"><div class="sheet"><div class="row"><b>${title}</b><button class="bare" onclick="closeSheet()">إغلاق ×</button></div>${h}</div></div>`)}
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
 <div class="slider"><button class="bare arrow" aria-label="السابق" onclick="page(pg-1)">›</button><button class="bare" onclick="jumpPage()">صفحة <b id="pn">${ar(p)}</b></button><input type="range" aria-label="رقم الصفحة" min="1" max="604" value="${p}" oninput="$('pn').textContent=ar(this.value)" onchange="page(+this.value)"><button class="bare" onclick="parts()">الجزء ${ar(locate(J,P[p]))}</button><button class="bare arrow" aria-label="التالي" onclick="page(pg+1)">‹</button></div>`);
 bar.innerHTML=`<button aria-label="الفهرس" onclick="home()">${icon('list')}</button><button onclick="home()" style="font-size:16px">${s.name}</button><button aria-label="بحث" onclick="home();$('find').focus()">${icon('search')}</button><button aria-label="العلامات" onclick="bookmarks()">${icon('mark')}</button><button aria-label="خيارات القراءة" onclick="options()">⋯</button>`;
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
function tools(){let total=Object.keys(seen).length;view(7,`<h2>الأدوات</h2><section><b>صفحات فتحتها　${ar(total)} من ٦٠٤</b><progress style="width:100%;accent-color:var(--gold)" max="604" value="${total}"></progress></section><div class="tiles">${[['clock','الصلاة والقبلة','prayer()'],['dua','السبحة والأذكار','dhikr()'],['list','فهرس الأجزاء','parts()'],['mark','العلامات','bookmarks()'],['note','الملاحظات','myNotes()'],['book','خطة الختمة','plan()'],['moon','المظهر الليلي','night()'],['search','البحث','home()'],['mic','تصحيح التلاوة','correctionOpen()']].map(([k,t,fn])=>`<button onclick="${fn}">${icon(k)}${t}</button>`).join('')}</div>`)}
function myNotes(){view(9,'<h2>ملاحظاتي</h2>');for(let key in notes){let [n,a]=key.split(':').map(Number),b=document.createElement('button');b.className='line';b.textContent=Q[n-1].name+' · '+ar(a)+' — '+notes[key];b.onclick=()=>{read(n,a);verse(starts[n]+a-1)};root.append(b)}if(!Object.keys(notes).length)root.insertAdjacentHTML('beforeend','<p>اضغط مطولًا على آية لإضافة ملاحظة.</p>')}
function plan(){let days=+L.days||30;view(9,`<h2>خطة الختمة</h2><select onchange="L.days=this.value;plan()">${[7,10,15,20,30,60].map(d=>`<option value="${d}" ${d===days?'selected':''}>${ar(d)} يومًا</option>`).join('')}</select>`+Array.from({length:days},(_,i)=>`<button class="line" onclick="page(${1+Math.floor(i*604/days)})">اليوم ${ar(i+1)}　·　ص ${ar(1+Math.floor(i*604/days))} إلى ${ar(Math.floor((i+1)*604/days))}</button>`).join(''))}
function books(){view(8,'<h2>المكتبة المقروءة</h2><p>التفسير والترجمة متاحان دون إنترنت</p>'+['التفسير الميسّر','ترجمة المعاني الإنجليزية'].map((t,i)=>`<button class="line" onclick="volume(${i},${+L['vol'+i]||1})">${icon('shelf')}${t}</button>`).join(''))}
function volume(i,n){L['vol'+i]=n;view(8,'<button onclick="books()">‹ المكتبة</button><select onchange="volume('+i+',+this.value)">'+Q.map(s=>`<option value="${s.id}" ${s.id===n?'selected':''}>${s.name}</option>`).join('')+'</select><small>'+(i?'Sahih International':'التفسير الميسّر · QuranEnc.com V1.0.1')+'</small>'+Q[n-1].verses.map(v=>`<section><button onclick="read(${n},${v.id})">الآية ${ar(v.id)}</button><div class="verse">${v.text}</div><div dir="${i?'ltr':'rtl'}">${i?v.translation:v.tafsir+' '+(v.notes||'')}</div></section>`).join(''))}
resume()
