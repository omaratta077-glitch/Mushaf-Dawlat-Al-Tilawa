package com.alatta.dawlattilawa;
import android.app.*;
import android.content.*;
import android.media.*;
import android.os.*;
import android.net.Uri;
import android.speech.*;
import android.webkit.*;
import android.widget.Toast;
import java.io.*;
import java.lang.reflect.*;
import java.net.*;
import java.util.*;
import org.json.*;
public class Main extends Activity {
 WebView web; MediaPlayer player; boolean ready; String chosen;
 int insetTop,insetBottom; // منطقتا أمان شريطي الحالة والتنقل بالبكسل
 SpeechRecognizer recognizer; boolean wantCorrection;
 // إعادة الاستماع بعد السكوت بلا حدّ للمحاولات، بتأخير متدرج
 // ٧٠٠ms يتضاعف حتى ٣ ثوانٍ، ويعود للبداية عند أي كلام/نتيجة.
 // لا يقف الاستماع إلا بإيقاف القارئ أو إتمام المقطع أو مغادرة
 // الشاشة أو رفض إذن الميكروفون/غياب الخدمة.
 Handler restartHandler=new Handler(Looper.getMainLooper());
 Runnable restartRunnable; int restartTries;
 boolean notifAsked; // طلب إذن الإشعارات مرة واحدة في عمر العملية
 BroadcastReceiver tasmeeStopReceiver;
 // محرك التسميع Golden-Quran/tasmee-engine (اختياري وقت البناء): يُستدعى بالانعكاس
 // حتى يبقى التطبيق قابلًا للبناء والعمل بدونه، فيرجع لتعرف SpeechRecognizer أعلاه.
 Object tasmeeChecker; boolean wantTasmee;
 volatile boolean dlPause,dlCancel; volatile int dlActive;
 int pendingSura,pendingFrom,pendingTo; String pendingWords;
 SharedPreferences prefs;
 public void onCreate(Bundle b){
  super.onCreate(b); prefs=getSharedPreferences("local",0);
  // ملفات .part تبقى لاستكمال تحميل التلاوة من حيث توقف
  web=new WebView(this); setContentView(web);
  // حشوة WebView لا تحرّك العناصر الثابتة (position:fixed) فكانت الأيقونات
  // تحت شريط الحالة وكبسولة الصفحة خلف شريط التنقل، وenv(safe-area) ترجع
  // صفرًا هنا. نمرّر القيم الحقيقية لمتغيرات CSS --sat/--sab بدلًا من ذلك.
  web.setOnApplyWindowInsetsListener((v,i)->{
   insetTop=i.getSystemWindowInsetTop();insetBottom=i.getSystemWindowInsetBottom();
   v.setPadding(0,0,0,0);applyInsets();return i;});
  web.getSettings().setJavaScriptEnabled(true);web.getSettings().setDomStorageEnabled(true);
  web.getSettings().setAllowFileAccess(false);web.getSettings().setAllowContentAccess(false);
  web.setWebChromeClient(new WebChromeClient());web.setWebViewClient(new WebViewClient(){
   public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){return true;}
   public void onPageFinished(WebView v,String url){applyInsets();}
  });
  web.addJavascriptInterface(new Bridge(),"Device");web.loadUrl("file:///android_asset/index.html");
  // زر «إيقاف» في إشعار خدمة التسميع الخلفية
  tasmeeStopReceiver=new BroadcastReceiver(){
   public void onReceive(Context c,Intent i){
    wantCorrection=false;cancelRestart();
    if(recognizer!=null)recognizer.cancel();
    stopTasmeeChecker();
    js("correctionStopFromNotification()");
   }};
  IntentFilter f=new IntentFilter(TasmeeService.BROADCAST_STOP);
  if(Build.VERSION.SDK_INT>=33)
   registerReceiver(tasmeeStopReceiver,f,Context.RECEIVER_NOT_EXPORTED);
  else registerReceiver(tasmeeStopReceiver,f);
 }
 // لا onPause يجمّد WebView: جلسة التسميع تكمل في الخلفية مع
 // الخدمة الأمامية، ومؤقّتات JS والجسر يبقيان يعملان. عند العودة
 // نستأنف صراحة تحسبًا لأي تجميد من النظام.
 protected void onResume(){
  super.onResume();
  if(web!=null){web.onResume();web.resumeTimers();}
 }
 // بدء خدمة الخلفية من المقدمة عند بدء الاستماع فعليًا (بعد منح
 // إذن الميكروفون، شرط نوع microphone). فشل البدء — كأن تكون
 // إعادة محاولة أثناء الخلفية ورفضها النظام — لا يوقف التسميع؛
 // يكمل الاستماع دون خدمة حتى العودة للمقدمة.
 void startTasmeeService(){
  if(Build.VERSION.SDK_INT>=33&&!notifAsked
     &&checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=0){
   notifAsked=true;
   // رفض إذن الإشعارات لا يعطّل التسميع؛ قد يخفي النظام الإشعار
   // فقط وتبقى الخدمة عاملة.
   try{requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},8);}
   catch(Exception ignored){}
  }
  try{
   Intent i=new Intent(this,TasmeeService.class);
   if(Build.VERSION.SDK_INT>=26)startForegroundService(i);
   else startService(i);
  }catch(Exception ignored){}
 }
 void stopTasmeeService(){
  try{stopService(new Intent(this,TasmeeService.class));}
  catch(Exception ignored){}
 }
 void cancelRestart(){
  if(restartRunnable!=null){restartHandler.removeCallbacks(restartRunnable);restartRunnable=null;}
 }
 void applyInsets(){
  float d=getResources().getDisplayMetrics().density;
  js(String.format(Locale.US,
   "document.documentElement.style.setProperty('--sat','%.1fpx');"
   +"document.documentElement.style.setProperty('--sab','%.1fpx');"
   +"if(window.fit)fit();",insetTop/d,insetBottom/d));
 }
 void msg(String m){runOnUiThread(()->Toast.makeText(this,m,Toast.LENGTH_LONG).show());}
 void js(String s){runOnUiThread(()->{if(!isDestroyed())web.evaluateJavascript(s,null);});}
 void stop(){if(player!=null){player.release();player=null;}ready=false;}
 void play(String uri){
  stop();try{
   player=new MediaPlayer();player.setDataSource(this,Uri.parse(uri));
   player.setOnPreparedListener(p->{if(p==player){ready=true;p.start();js("statusText('جاري التشغيل')");}});
   player.setOnCompletionListener(p->js("statusText('انتهت التلاوة')"));
   player.setOnErrorListener((p,x,y)->{js("statusText('تعذّر التشغيل، تحقق من الاتصال أو الملف')");return true;});
   player.prepareAsync();
  }catch(Exception e){msg("تعذّر تشغيل الصوت");}
 }
 String remote(int n){if(n<1||n>114)throw new IllegalArgumentException();return String.format(Locale.US,"https://cdn.mp3quran.net/audio/mishary-alafasy/r1/%03d.mp3",n);}
 File local(int n){return new File(getFilesDir(),n+".mp3");}
 public class Bridge{

  // تصحيح التلاوة: تعرف صوتي عربي يمرر النتائج المؤقتة والنهائية للواجهة
  @JavascriptInterface public void startCorrection(){runOnUiThread(()->{
   wantTasmee=false;
   if(checkSelfPermission("android.permission.RECORD_AUDIO")!=0){
    requestPermissions(new String[]{"android.permission.RECORD_AUDIO"},7);return;}
   beginCorrection();
  });}
  @JavascriptInterface public void stopCorrection(){runOnUiThread(()->{
   wantCorrection=false;cancelRestart();
   if(recognizer!=null)recognizer.cancel();
   Main.this.stopTasmeeService();
  });}
  // إيقاف خدمة الخلفية وحدها (نهاية جلسة من الواجهة: خطأ إذن/غياب
  // خدمة، إتمام، مغادرة) دون لمس التعرف.
  @JavascriptInterface public void stopTasmeeService(){runOnUiThread(()->{
   Main.this.stopTasmeeService();
  });}
  // محرك التسميع: الواجهة تفضّله إن توفرت مكتبته ونموذجه في APK، وإلا ترجع لما فوق.
  @JavascriptInterface public boolean tasmeeAvailable(){return tasmeePresent();}
  // عدد كلمات كل آية عند المحرك (جدول المقاطع)، لمطابقته مع نص الواجهة قبل البدء.
  // يعيد "" عند غياب المكتبة أو تعذّر قراءة الجدول، فتستخدم الواجهة الاحتياطي.
  @JavascriptInterface public String tasmeeWordCounts(int sura,int from,int to){
   try{
    List<?> ayahs=tasmeeSnapshot(sura,from,to,null);
    if(ayahs==null||ayahs.isEmpty())return "";
    JSONArray counts=new JSONArray();
    for(Object a:ayahs)counts.put(((List<?>)call(a,"getWords")).size());
    return counts.toString();
   }catch(Throwable e){return "";}
  }
  // wordsJson: مصفوفة آيات، كل آية مصفوفة كلمات المصحف كما تعرضها الواجهة.
  // يعيد false فورًا إن غابت المكتبة، فتبدأ الواجهة التعرف الاحتياطي دون انتظار.
  @JavascriptInterface public boolean startTasmee(int sura,int from,int to,String wordsJson){
   if(sura<1||sura>114||from<1||to<from||to-from>9||!tasmeePresent())return false;
   runOnUiThread(()->{
    pendingSura=sura;pendingFrom=from;pendingTo=to;pendingWords=wordsJson;wantTasmee=true;
    if(checkSelfPermission("android.permission.RECORD_AUDIO")!=0){
     requestPermissions(new String[]{"android.permission.RECORD_AUDIO"},7);return;}
    beginTasmee();
   });
   return true;
  }
  @JavascriptInterface public void stopTasmee(){runOnUiThread(()->{
   stopTasmeeChecker();Main.this.stopTasmeeService();
  });}
  @JavascriptInterface public void share(String text){runOnUiThread(()->startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT,text),"مشاركة الآية")));}
  @JavascriptInterface public void copy(String text){((android.content.ClipboardManager)getSystemService(CLIPBOARD_SERVICE)).setPrimaryClip(android.content.ClipData.newPlainText("آية",text));msg("تم النسخ");}
  @JavascriptInterface public boolean saved(int n){return local(n).exists();}
  @JavascriptInterface public void listen(int n){if(n>0&&n<=114)runOnUiThread(()->play(saved(n)?Uri.fromFile(local(n)).toString():remote(n)));}
  @JavascriptInterface public void pause(){runOnUiThread(()->{if(ready){if(player.isPlaying()){player.pause();js("statusText('متوقف مؤقتًا')");}else{player.start();js("statusText('جاري التشغيل')");}}});}
  @JavascriptInterface public void end(){runOnUiThread(()->stop());}
  @JavascriptInterface public long savedSize(int n){return local(n).exists()?local(n).length():0;}
  @JavascriptInterface public void audioSize(int n){if(n<1||n>114)return;new Thread(()->{
   try{HttpURLConnection c=(HttpURLConnection)new URL(remote(n)).openConnection();
    c.setRequestMethod("HEAD");c.setConnectTimeout(10000);c.setReadTimeout(15000);
    long len=c.getContentLengthLong();c.disconnect();
    js("window.onAudioSize&&onAudioSize("+n+","+len+")");
   }catch(Exception ignored){}
  }).start();}
  @JavascriptInterface public void pauseDownload(){dlPause=true;}
  @JavascriptInterface public void cancelDownload(int n){dlCancel=true;dlPause=false;
   new Thread(()->{try{Thread.sleep(600);}catch(Exception ignored){}
    new File(getFilesDir(),n+".part").delete();}).start();}
  @JavascriptInterface public void download(int n){if(n<1||n>114||dlActive==n)return;
   dlActive=n;dlPause=false;dlCancel=false;
   new Thread(()->{
   File tmp=new File(getFilesDir(),n+".part");
   try{
    long have=tmp.exists()?tmp.length():0;
    HttpURLConnection c=(HttpURLConnection)new URL(remote(n)).openConnection();
    c.setConnectTimeout(15000);c.setReadTimeout(30000);
    if(have>0)c.setRequestProperty("Range","bytes="+have+"-");
    int code=c.getResponseCode();
    boolean append=have>0&&code==206;
    if(!append)have=0;
    long total=c.getContentLengthLong()>0?have+c.getContentLengthLong():-1;
    try(InputStream in=c.getInputStream();OutputStream out=new FileOutputStream(tmp,append)){
     byte[] buf=new byte[32768];int len;long done=have;int lastPct=-1;
     while((len=in.read(buf))!=-1){
      if(dlCancel){out.close();tmp.delete();
       js("window.onAudioDownload&&onAudioDownload("+n+",'error',0)");return;}
      if(dlPause){out.flush();
       js("window.onAudioDownload&&onAudioDownload("+n+",'paused',"+(total>0?(done*100/total):0)+")");return;}
      out.write(buf,0,len);done+=len;
      int pct=total>0?(int)(done*100/total):0;
      if(pct!=lastPct){lastPct=pct;
       js("window.onAudioDownload&&onAudioDownload("+n+",'progress',"+pct+")");}}}
    if(tmp.length()<4096||(total>0&&tmp.length()!=total)||!tmp.renameTo(local(n)))throw new IOException();
    js("window.onAudioDownload&&onAudioDownload("+n+",'done',100)");js("refreshSaved()");
   }catch(Exception e){
    js("window.onAudioDownload&&onAudioDownload("+n+",'error',0)");}
   finally{dlActive=0;}
  }).start();}
  @JavascriptInterface public void remove(int n){local(n).delete();new File(getFilesDir(),n+".part").delete();}
  @JavascriptInterface public void pick(int mode){runOnUiThread(()->startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("audio/*"),mode==1?1:2));}
  @JavascriptInterface public void track(int id){String u=prefs.getString("track"+id,null);if(u!=null)runOnUiThread(()->play(u));}
  @JavascriptInterface public void schedule(String data){
   runOnUiThread(()->{try{
    JSONArray a=new JSONArray(data);
    if(a.length()>0&&Build.VERSION.SDK_INT>=33&&checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=0)requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},5);
    AlarmManager am=getSystemService(AlarmManager.class);
    for(int i=0;i<155;i++){
     Intent intent=new Intent(Main.this,Reminder.class);
     if(i<a.length())intent.putExtra("name",a.getJSONArray(i).getString(1));
     PendingIntent p=PendingIntent.getBroadcast(Main.this,i,intent,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
     if(i<a.length())am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,a.getJSONArray(i).getLong(0),p);else am.cancel(p);
    }
   }catch(Exception e){msg("تعذّرت جدولة التنبيهات");}});
  }
 }

 void correctionError(String m){
  wantCorrection=false;cancelRestart();
  // خطأ عابر (شبكة/خادم) تعيد الواجهة المحاولة بعده بلا حدّ، فتبقى
  // خدمة الخلفية عاملة عبر الفجوة؛ الإذن المرفوض وغياب الخدمة
  // وحدهما ينهيان الجلسة والخدمة.
  if(m.contains("إذن الميكروفون")||m.contains("غير متاحة")||m.contains("غير متاح"))
   stopTasmeeService();
  js("correctionNativeError("+JSONObject.quote(m)+")");
 }
 void beginCorrection(){
  if(!SpeechRecognizer.isRecognitionAvailable(this)){
   correctionError("خدمة التعرف الصوتي غير متاحة على هذا الجهاز. جرّب التجربة اليدوية.");return;}
  wantCorrection=true;
  startTasmeeService(); // الخلفية: خدمة ميكروفون أمامية طوال الجلسة
  if(recognizer==null){
   recognizer=SpeechRecognizer.createSpeechRecognizer(this);
   recognizer.setRecognitionListener(new RecognitionListener(){
    public void onReadyForSpeech(Bundle p){restartTries=0;js("correctionNativeReady()");}
    public void onBeginningOfSpeech(){restartTries=0;}
    public void onRmsChanged(float v){}
    public void onBufferReceived(byte[] b){}
    public void onEndOfSpeech(){}
    public void onEvent(int t,Bundle p){}
    public void onPartialResults(Bundle r){
     restartTries=0;
     ArrayList<String> a=r.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
     if(a!=null&&!a.isEmpty())js("correctionNativeResult("+JSONObject.quote(a.get(0))+",false)");}
    public void onResults(Bundle r){
     restartTries=0;
     ArrayList<String> a=r.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
     if(a!=null&&!a.isEmpty())js("correctionNativeResult("+JSONObject.quote(a.get(0))+",true)");
     restartCorrection();}
    public void onError(int e){
     // سكوت مهما طال أو انقطاع عابر: أعد الاستماع وحدك بلا حدّ
     // للمحاولات، الجلسة والعداد في الواجهة لا يُمسّان؛ إيقاف
     // القارئ بنفسه وحده ينهي الجلسة.
     if(e==SpeechRecognizer.ERROR_NO_MATCH||e==SpeechRecognizer.ERROR_SPEECH_TIMEOUT
        ||e==SpeechRecognizer.ERROR_RECOGNIZER_BUSY||e==SpeechRecognizer.ERROR_CLIENT
        ||e==SpeechRecognizer.ERROR_AUDIO
        ||e==SpeechRecognizer.ERROR_TOO_MANY_REQUESTS){restartCorrection();return;}
     if(e==SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS)
      correctionError("لم يُمنح إذن الميكروفون. فعّله من إعدادات التطبيق أو استخدم التجربة اليدوية.");
     else if(e==SpeechRecognizer.ERROR_NETWORK||e==SpeechRecognizer.ERROR_NETWORK_TIMEOUT
        ||e==SpeechRecognizer.ERROR_SERVER)
      // الواجهة تعيد المحاولة بعده بلا حدّ أيضًا (انقطاع عابر)
      correctionError("تعذّر التعرف الصوتي، تحقق من الاتصال بالإنترنت أو استخدم التجربة اليدوية.");
     else correctionError("خدمة التعرف الصوتي غير متاحة على هذا الجهاز. جرّب التجربة اليدوية.");}
   });
  }
  listenCorrection();
 }
 void listenCorrection(){
  if(!wantCorrection||recognizer==null)return;
  Intent i=new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
  i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL,RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
  i.putExtra(RecognizerIntent.EXTRA_LANGUAGE,"ar-SA");
  i.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS,true);
  i.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS,1);
  i.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS,7000);
  i.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS,5000);
  try{recognizer.startListening(i);}
  catch(Exception e){
   // بدء متعثر لحظيًا (جلسة سابقة تُغلق/مشغول): إعادة محاولة
   // بتأخير متدرج بدل إنهاء الجلسة، ما دام القارئ لم يوقفها.
   restartCorrection();
  }
 }
 void restartCorrection(){
  // متابعة الاستماع تلقائيًا بلا حدّ حتى يوقفها القارئ بنفسه أو
  // يتمّ المقطع أو يغادر الشاشة؛ تأخير ٧٠٠ms يتضاعف حتى ٣ ثوانٍ.
  if(!wantCorrection)return;
  cancelRestart();
  long delay=Math.min(3000L,700L*(1L<<Math.min(restartTries,3)));
  if(restartTries<10)restartTries++;
  restartRunnable=()->{restartRunnable=null;if(wantCorrection)listenCorrection();};
  restartHandler.postDelayed(restartRunnable,delay);
 }
 // ---- محرك التسميع Golden-Quran/tasmee-engine 0.4.7 (org.goldenquran.tasmee) ----
 // API كما في README والمصدر: TrackedSession.of(context,sura,from,to,text).snapshot()
 // ثم TasmeeChecker(context,sura,ayahs,listener,lane).prepare()/start()/stop()/release()
 // والمستمع onProgress(List<TrackedAyah>,int)/onComplete/onError/onListening/onLevel.
 // كل ذلك بالانعكاس: لا اعتماد ترجمة على المكتبة، وغيابها يعني الاحتياطي فقط.
 boolean tasmeePresent(){
  try{
   Class.forName("org.goldenquran.tasmee.TasmeeChecker");
   Class.forName("org.goldenquran.tasmee.TrackedSession");
   Class.forName("kotlin.jvm.functions.Function2");
   String[] files=getAssets().list("tasmee");
   if(files==null)return false;
   boolean model=false,spans=false;
   for(String f:files){if("model.tsm".equals(f))model=true;if("word_spans.json".equals(f))spans=true;}
   return model&&spans;
  }catch(Throwable e){return false;}
 }
 Object call(Object target,String method)throws Exception{
  return target.getClass().getMethod(method).invoke(target);
 }
 String callString(Object target,String... methods){
  for(String m:methods)try{Object v=call(target,m);return v==null?"":String.valueOf(v);}
  catch(Exception ignored){}
  return "";
 }
 boolean callBool(Object target,String... methods){
  for(String m:methods)try{return Boolean.TRUE.equals(call(target,m));}
  catch(Exception ignored){}
  return false;
 }
 // نص كلمات الواجهة للمحرك: دالة Kotlin ‏(ayah,word)->String هي Function2 في JVM.
 Object tasmeeTextFunction(final int from,final JSONArray words)throws Exception{
  Class<?> fn=Class.forName("kotlin.jvm.functions.Function2");
  return java.lang.reflect.Proxy.newProxyInstance(getClassLoader(),new Class<?>[]{fn},(proxy,method,args)->{
   if("invoke".equals(method.getName())&&args!=null&&args.length==2&&words!=null){
    try{
     JSONArray ayah=words.optJSONArray(((Number)args[0]).intValue()-from);
     if(ayah!=null)return ayah.optString(((Number)args[1]).intValue(),"");
    }catch(Exception ignored){}
    return "";
   }
   if("toString".equals(method.getName()))return "tasmeeText";
   if("hashCode".equals(method.getName()))return System.identityHashCode(proxy);
   if("equals".equals(method.getName()))return proxy==(args==null?null:args[0]);
   return null;
  });
 }
 List<?> tasmeeSnapshot(int sura,int from,int to,JSONArray words)throws Exception{
  Class<?> sessionClass=Class.forName("org.goldenquran.tasmee.TrackedSession");
  Object companion=sessionClass.getField("Companion").get(null);
  Class<?> fn=Class.forName("kotlin.jvm.functions.Function2");
  Method of=companion.getClass().getMethod("of",Context.class,int.class,int.class,int.class,fn);
  Object session=of.invoke(companion,this,sura,from,to,tasmeeTextFunction(from,words));
  return (List<?>)call(session,"snapshot");
 }
 String tasmeeJson(List<?> ayahs)throws Exception{
  JSONArray out=new JSONArray();
  for(Object a:ayahs){
   JSONObject ayah=new JSONObject();
   ayah.put("ayah",((Number)call(a,"getAyahNumber")).intValue());
   ayah.put("complete",callBool(a,"isComplete","getIsComplete"));
   JSONArray words=new JSONArray();
   for(Object w:(List<?>)call(a,"getWords")){
    JSONObject word=new JSONObject();
    word.put("text",callString(w,"getText"));
    word.put("spoken",callString(w,"getSpokenText"));
    word.put("status",callString(w,"getStatus"));
    word.put("reason",callString(w,"getReason"));
    word.put("excluded",callBool(w,"getExcluded","isExcluded"));
    words.put(word);
   }
   ayah.put("words",words);out.put(ayah);
  }
  return new JSONObject().put("ayahs",out).toString();
 }
 void tasmeeSend(List<?> ayahs,int current,boolean complete){
  try{js("correctionTasmeeProgress("+JSONObject.quote(tasmeeJson(ayahs))+","+current+","+complete+")");}
  catch(Exception ignored){}
 }
 void tasmeeFail(String message){
  wantTasmee=false;releaseTasmeeChecker();
  js("correctionTasmeeError("+JSONObject.quote(message)+",true)");
 }
 void beginTasmee(){
  releaseTasmeeChecker();
  startTasmeeService(); // المحرك يفتح الميكروفون بنفسه، والخدمة تحميه في الخلفية
  try{
   JSONArray words=pendingWords==null?null:new JSONArray(pendingWords);
   List<?> ayahs=tasmeeSnapshot(pendingSura,pendingFrom,pendingTo,words);
   if(ayahs==null||ayahs.isEmpty()){tasmeeFail("تعذّر تجهيز مقطع التسميع.");return;}
   Class<?> checkerClass=Class.forName("org.goldenquran.tasmee.TasmeeChecker");
   Class<?> listenerClass=Class.forName("org.goldenquran.tasmee.TasmeeChecker$Listener");
   Class<?> laneClass=Class.forName("org.goldenquran.tasmee.TasmeePhonemeLane");
   Object listener=java.lang.reflect.Proxy.newProxyInstance(getClassLoader(),new Class<?>[]{listenerClass},
    (proxy,method,args)->{
     String name=method.getName();
     if("onProgress".equals(name)&&args!=null&&args.length==2)
      tasmeeSend((List<?>)args[0],((Number)args[1]).intValue(),false);
     else if("onComplete".equals(name)&&args!=null&&args.length==1){
      // إتمام المقطع يوقف التسجيل والخدمة وحده (مواصفة عمر السابقة)
      tasmeeSend((List<?>)args[0],-1,true);wantTasmee=false;releaseTasmeeChecker();
      stopTasmeeService();}
     else if("onError".equals(name)&&args!=null&&args.length==1)
      tasmeeFail(String.valueOf(args[0]));
     else if("onListening".equals(name))js("correctionTasmeeReady()");
     else if("toString".equals(name))return "tasmeeListener";
     else if("hashCode".equals(name))return System.identityHashCode(proxy);
     else if("equals".equals(name))return proxy==(args==null?null:args[0]);
     return null; // onLevel وغيره: لا حاجة له في الواجهة
    });
   Object lane=laneClass.getConstructor(Context.class).newInstance(this);
   tasmeeChecker=checkerClass
    .getConstructor(Context.class,int.class,List.class,listenerClass,laneClass)
    .newInstance(this,pendingSura,ayahs,listener,lane);
   call(tasmeeChecker,"prepare"); // تحميل النموذج مسبقًا
   call(tasmeeChecker,"start");   // المحرك يفتح الميكروفون بنفسه (16kHz)
  }catch(Throwable e){
   Throwable cause=e instanceof InvocationTargetException&&((InvocationTargetException)e).getCause()!=null
    ?((InvocationTargetException)e).getCause():e;
   tasmeeFail("تعذّر تشغيل محرك التسميع ("+cause.getClass().getSimpleName()+").");
  }
 }
 void stopTasmeeChecker(){
  wantTasmee=false;
  // stop وحده: آخر مقطع صوتي يصل كنهائي ويُحسب، ثم يُحرَّر عند البدء التالي/الإغلاق.
  if(tasmeeChecker!=null)try{call(tasmeeChecker,"stop");}catch(Exception ignored){}
 }
 void releaseTasmeeChecker(){
  if(tasmeeChecker==null)return;
  Object checker=tasmeeChecker;tasmeeChecker=null;
  try{call(checker,"release");}catch(Exception ignored){}
 }
 public void onRequestPermissionsResult(int code,String[] perms,int[] results){
  super.onRequestPermissionsResult(code,perms,results);
  if(code!=7)return;
  if(results.length>0&&results[0]==0){if(wantTasmee)beginTasmee();else beginCorrection();}
  else if(wantTasmee){wantTasmee=false;stopTasmeeService();
   js("correctionTasmeeError("+JSONObject.quote("لم يُمنح إذن الميكروفون، فلا يمكن التسميع الصوتي. يمكنك استخدام التجربة اليدوية.")+",false)");}
  else correctionError("لم يُمنح إذن الميكروفون، فلا يمكن التصحيح الصوتي. يمكنك استخدام التجربة اليدوية.");
 }
 protected void onActivityResult(int code,int result,Intent data){
  super.onActivityResult(code,result,data);if(result!=RESULT_OK||data==null)return;
  try{Uri u=data.getData();getContentResolver().takePersistableUriPermission(u,Intent.FLAG_GRANT_READ_URI_PERMISSION);
   if(code==1){int id=prefs.getInt("count",0)+1;prefs.edit().putInt("count",id).putString("track"+id,u.toString()).apply();js("addTrack("+id+")");}
   else{prefs.edit().putString("adhan",u.toString()).apply();msg("تم اختيار صوت الأذان");}
  }catch(Exception e){msg("اختر ملفًا محليًا متاحًا");}
 }
 public void onBackPressed(){web.evaluateJavascript("back()",s->{if("false".equals(s))finish();});}
 protected void onDestroy(){
  stop();wantCorrection=false;wantTasmee=false;cancelRestart();
  stopTasmeeService();releaseTasmeeChecker();
  if(tasmeeStopReceiver!=null){try{unregisterReceiver(tasmeeStopReceiver);}catch(Exception ignored){}tasmeeStopReceiver=null;}
  if(recognizer!=null){recognizer.destroy();recognizer=null;}
  web.destroy();super.onDestroy();
 }
}
