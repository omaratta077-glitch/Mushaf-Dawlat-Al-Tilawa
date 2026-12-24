package com.alatta.dawlattilawa;
import android.app.*;
import android.content.*;
import android.content.pm.ServiceInfo;
import android.os.*;
// خدمة أمامية بنوع الميكروفون: تُبقي جلسة التسميع حية في الخلفية
// (خروج من التطبيق أو إطفاء الشاشة) حتى يوقفها القارئ بنفسه من
// الميكروفون أو من زر «إيقاف» في الإشعار، أو يتمّ المقطع، أو يغادر
// شاشة التسميع. بدونها يقتل النظام العملية أو يقطع الميكروفون عن
// التطبيق الخلفي فتقف إعادة الاستماع بعد السكوت.
// الإشعار ظاهر دائمًا أثناء عملها (شرط أندرويد للخدمات الأمامية)،
// وقفل إيقاظ جزئي يبقي المعالج يعمل لإعادة تشغيل التعرف والعداد
// والشاشة مطفأة؛ يُحرَّر عند توقف الخدمة دائمًا.
public class TasmeeService extends Service {
 public static final String ACTION_STOP="com.alatta.dawlattilawa.TASMEE_STOP";
 // بثّ داخلي يصل Main ليوقف التعرف/المحرك ويحفظ النتيجة عند ضغط
 // «إيقاف» في الإشعار؛ الخدمة توقف نفسها في كل الأحوال.
 public static final String BROADCAST_STOP="com.alatta.dawlattilawa.TASMEE_STOPPED_BY_USER";
 static final int NOTIF_ID=41;
 PowerManager.WakeLock wakeLock;
 public IBinder onBind(Intent i){return null;}
 public int onStartCommand(Intent intent,int flags,int startId){
  if(intent!=null&&ACTION_STOP.equals(intent.getAction())){
   Intent b=new Intent(BROADCAST_STOP);b.setPackage(getPackageName());
   sendBroadcast(b);
   stopForeground(STOP_FOREGROUND_REMOVE);
   stopSelf();
   return START_NOT_STICKY;
  }
  if(Build.VERSION.SDK_INT>=29)
   startForeground(NOTIF_ID,notification(),
    ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE);
  else startForeground(NOTIF_ID,notification());
  if(wakeLock==null){
   PowerManager pm=getSystemService(PowerManager.class);
   if(pm!=null){
    wakeLock=pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK,"Tilawa:Tasmee");
    wakeLock.setReferenceCounted(false);
   }
  }
  if(wakeLock!=null&&!wakeLock.isHeld())wakeLock.acquire();
  // إن قتل النظام الخدمة رغم ذلك لا يعيدها وحده بلا جلسة؛ البدء
  // التالي يكون من ضغطة القارئ على الميكروفون في المقدمة.
  return START_NOT_STICKY;
 }
 Notification notification(){
  NotificationManager nm=getSystemService(NotificationManager.class);
  String channel="tasmee";
  if(nm!=null)nm.createNotificationChannel(
   new NotificationChannel(channel,"التسميع",NotificationManager.IMPORTANCE_LOW));
  Intent open=new Intent(this,Main.class)
   .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP);
  PendingIntent openPi=PendingIntent.getActivity(this,0,open,
   PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
  Intent stop=new Intent(this,TasmeeService.class).setAction(ACTION_STOP);
  PendingIntent stopPi=PendingIntent.getService(this,1,stop,
   PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
  return new Notification.Builder(this,channel)
   .setSmallIcon(android.R.drawable.ic_btn_speak_now)
   .setContentTitle("التسميع شغال")
   .setContentText("يستمع الآن حتى توقفه بنفسك. اضغط للعودة إلى المصحف.")
   .setContentIntent(openPi)
   .setOngoing(true)
   .setOnlyAlertOnce(true)
   .addAction(new Notification.Action.Builder(
     android.R.drawable.ic_media_pause,"إيقاف",stopPi).build())
   .build();
 }
 public void onDestroy(){
  if(wakeLock!=null&&wakeLock.isHeld())wakeLock.release();
  wakeLock=null;
  super.onDestroy();
 }
}
