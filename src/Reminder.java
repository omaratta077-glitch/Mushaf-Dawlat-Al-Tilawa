package com.alatta.dawlattilawa;
import android.app.*;
import android.content.*;
import android.net.Uri;
import android.media.AudioAttributes;
public class Reminder extends BroadcastReceiver{
 public void onReceive(Context c,Intent i){
  NotificationManager nm=c.getSystemService(NotificationManager.class);
  String audio=c.getSharedPreferences("local",0).getString("adhan","");
  String id="prayer"+audio.hashCode();
  NotificationChannel ch=new NotificationChannel(id,"مواقيت الصلاة",4);
  if(!audio.isEmpty())ch.setSound(Uri.parse(audio),new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION).build());
  nm.createNotificationChannel(ch);
  nm.notify(8,new Notification.Builder(c,id).setSmallIcon(android.R.drawable.ic_lock_idle_alarm).setContentTitle("مصحف دولة التلاوة").setContentText("موعد صلاة "+i.getStringExtra("name")).setAutoCancel(true).setContentIntent(PendingIntent.getActivity(c,0,new Intent(c,Main.class),PendingIntent.FLAG_IMMUTABLE)).build());
 }
}
