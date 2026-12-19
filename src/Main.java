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
import java.net.*;
import java.util.*;
import org.json.*;
public class Main extends Activity {
 WebView web; MediaPlayer player; boolean ready; String chosen;
 SpeechRecognizer recognizer; boolean wantCorrection;
 SharedPreferences prefs;
 public void onCreate(Bundle b){
  super.onCreate(b); prefs=getSharedPreferences("local",0);
  for(File f:getFilesDir().listFiles())if(f.getName().endsWith(".part"))f.delete();
  web=new WebView(this); setContentView(web);
  web.setOnApplyWindowInsetsListener((v,i)->{v.setPadding(i.getSystemWindowInsetLeft(),i.getSystemWindowInsetTop(),i.getSystemWindowInsetRight(),i.getSystemWindowInsetBottom());return i;});
  web.getSettings().setJavaScriptEnabled(true);web.getSettings().setDomStorageEnabled(true);
  web.getSettings().setAllowFileAccess(false);web.getSettings().setAllowContentAccess(false);
  web.setWebChromeClient(new WebChromeClient());web.setWebViewClient(new WebViewClient(){public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){return true;}});
  web.addJavascriptInterface(new Bridge(),"Device");web.loadUrl("file:///android_asset/index.html");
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
 String remote(int n){if(n<1||n>114)throw new IllegalArgumentException();return String.format(Locale.US,"https://server8.mp3quran.net/afs/%03d.mp3",n);}
 File local(int n){return new File(getFilesDir(),n+".mp3");}
 public class Bridge{

  // تصحيح التلاوة: تعرف صوتي عربي يمرر النتائج المؤقتة والنهائية للواجهة
  @JavascriptInterface public void startCorrection(){runOnUiThread(()->{
   if(checkSelfPermission("android.permission.RECORD_AUDIO")!=0){
    requestPermissions(new String[]{"android.permission.RECORD_AUDIO"},7);return;}
   beginCorrection();
  });}
  @JavascriptInterface public void stopCorrection(){runOnUiThread(()->{
   wantCorrection=false;
   if(recognizer!=null)recognizer.cancel();
  });}
  @JavascriptInterface public void share(String text){runOnUiThread(()->startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT,text),"مشاركة الآية")));}
  @JavascriptInterface public void copy(String text){((android.content.ClipboardManager)getSystemService(CLIPBOARD_SERVICE)).setPrimaryClip(android.content.ClipData.newPlainText("آية",text));msg("تم النسخ");}
  @JavascriptInterface public boolean saved(int n){return local(n).exists();}
  @JavascriptInterface public void listen(int n){if(n>0&&n<=114)runOnUiThread(()->play(saved(n)?Uri.fromFile(local(n)).toString():remote(n)));}
  @JavascriptInterface public void pause(){runOnUiThread(()->{if(ready){if(player.isPlaying()){player.pause();js("statusText('متوقف مؤقتًا')");}else{player.start();js("statusText('جاري التشغيل')");}}});}
  @JavascriptInterface public void end(){runOnUiThread(()->stop());}
  @JavascriptInterface public void download(int n){if(n<1||n>114)return;new Thread(()->{
   File tmp=new File(getFilesDir(),n+".part");
   try{if(!tmp.createNewFile()){msg("التحميل جارٍ أو متوقف، أعد فتح التطبيق إذا لزم");return;}
    URLConnection c=new URL(remote(n)).openConnection();c.setConnectTimeout(15000);c.setReadTimeout(30000);
    try(InputStream in=c.getInputStream();OutputStream out=new FileOutputStream(tmp)){
     byte[] buf=new byte[32768];int len;while((len=in.read(buf))!=-1)out.write(buf,0,len);}
    if(tmp.length()<4096||(c.getContentLengthLong()>0&&tmp.length()!=c.getContentLengthLong())||!tmp.renameTo(local(n)))throw new IOException();
    msg("تم حفظ التلاوة");js("refreshSaved()");
   }catch(Exception e){tmp.delete();msg("تعذّر التحميل");}
  }).start();}
  @JavascriptInterface public void remove(int n){local(n).delete();}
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

 void correctionError(String m){wantCorrection=false;js("correctionNativeError("+JSONObject.quote(m)+")");}
 void beginCorrection(){
  if(!SpeechRecognizer.isRecognitionAvailable(this)){
   correctionError("خدمة التعرف الصوتي غير متاحة على هذا الجهاز. جرّب التجربة اليدوية.");return;}
  wantCorrection=true;
  if(recognizer==null){
   recognizer=SpeechRecognizer.createSpeechRecognizer(this);
   recognizer.setRecognitionListener(new RecognitionListener(){
    public void onReadyForSpeech(Bundle p){js("correctionNativeReady()");}
    public void onBeginningOfSpeech(){}
    public void onRmsChanged(float v){}
    public void onBufferReceived(byte[] b){}
    public void onEndOfSpeech(){}
    public void onEvent(int t,Bundle p){}
    public void onPartialResults(Bundle r){
     ArrayList<String> a=r.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
     if(a!=null&&!a.isEmpty())js("correctionNativeResult("+JSONObject.quote(a.get(0))+",false)");}
    public void onResults(Bundle r){
     ArrayList<String> a=r.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
     if(a!=null&&!a.isEmpty())js("correctionNativeResult("+JSONObject.quote(a.get(0))+",true)");
     restartCorrection();}
    public void onError(int e){
     if(e==SpeechRecognizer.ERROR_NO_MATCH||e==SpeechRecognizer.ERROR_SPEECH_TIMEOUT
        ||e==SpeechRecognizer.ERROR_RECOGNIZER_BUSY){restartCorrection();return;}
     if(e==SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS)
      correctionError("لم يُمنح إذن الميكروفون. فعّله من إعدادات التطبيق أو استخدم التجربة اليدوية.");
     else if(e==SpeechRecognizer.ERROR_NETWORK||e==SpeechRecognizer.ERROR_NETWORK_TIMEOUT
        ||e==SpeechRecognizer.ERROR_SERVER)
      correctionError("تعذّر التعرف الصوتي، تحقق من الاتصال بالإنترنت أو استخدم التجربة اليدوية.");
     else correctionError("تعذّر التعرف الصوتي على هذا الجهاز. جرّب التجربة اليدوية.");}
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
  i.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS,4000);
  i.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS,3000);
  try{recognizer.startListening(i);}
  catch(Exception e){correctionError("تعذّر بدء الميكروفون. جرّب التجربة اليدوية.");}
 }
 void restartCorrection(){
  // متابعة الاستماع تلقائيًا حتى يضغط القارئ إيقاف أو يغادر الشاشة
  if(!wantCorrection)return;
  new Handler(Looper.getMainLooper()).postDelayed(()->{if(wantCorrection)listenCorrection();},400);
 }
 public void onRequestPermissionsResult(int code,String[] perms,int[] results){
  super.onRequestPermissionsResult(code,perms,results);
  if(code!=7)return;
  if(results.length>0&&results[0]==0)beginCorrection();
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
 protected void onDestroy(){stop();wantCorrection=false;if(recognizer!=null){recognizer.destroy();recognizer=null;}web.destroy();super.onDestroy();}
}
