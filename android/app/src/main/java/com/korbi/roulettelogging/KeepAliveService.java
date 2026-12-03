package com.korbi.roulettelogging;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;

/** Foreground service: keeps the app (read aloud, voice) running while the screen is off. */
public class KeepAliveService extends Service {
    private PowerManager.WakeLock lock;

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && "STOP".equals(intent.getAction())) {
            BackgroundPlugin.stopReading();
            stopSelf();
            return START_NOT_STICKY;
        }
        NotificationManager nm = getSystemService(NotificationManager.class);
        if (Build.VERSION.SDK_INT >= 26) {
            // New id: channel settings (lock-screen visibility) cannot be changed after creation.
            NotificationChannel ch = new NotificationChannel("keepalive2", "Vorlesen / Reading", NotificationManager.IMPORTANCE_LOW);
            ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            nm.createNotificationChannel(ch);
        }
        PendingIntent open = PendingIntent.getActivity(this, 0, new Intent(this, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, "keepalive2") : new Notification.Builder(this);
        Intent stop = new Intent(this, KeepAliveService.class).setAction("STOP");
        PendingIntent stopPi = PendingIntent.getService(this, 1, stop, PendingIntent.FLAG_IMMUTABLE);
        String big = intent == null ? "" : intent.getStringExtra("big");
        b.setContentTitle(intent == null ? "" : intent.getStringExtra("title"))
            .setContentText(intent == null ? "" : intent.getStringExtra("text"))
            .setSmallIcon(getApplicationInfo().icon)
            .setContentIntent(open)
            .setVisibility(Notification.VISIBILITY_PUBLIC) // show the numbers on the lock screen too
            .setOnlyAlertOnce(true)
            .setOngoing(true)
            .addAction(0, intent == null ? "Stop" : intent.getStringExtra("stop"), stopPi);
        if (big != null && !big.isEmpty()) b.setStyle(new Notification.BigTextStyle().bigText(big));
        Notification n = b.build();
        if (Build.VERSION.SDK_INT >= 29) startForeground(1, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        else startForeground(1, n);
        if (lock == null) lock = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "korbi:keepalive");
        // Every spin restarts the service, which renews the lock: it only runs out if nobody plays for 4 h.
        if (lock.isHeld()) lock.release();
        lock.acquire(4 * 60 * 60 * 1000L);
        return START_NOT_STICKY;
    }

    @Override
    public void onDestroy() {
        if (lock != null && lock.isHeld()) lock.release();
        super.onDestroy();
    }

    @Override
    public void onTaskRemoved(Intent rootIntent) {
        stopSelf();
    }

    @Override
    public IBinder onBind(Intent i) { return null; }
}
