package com.korbi.roulettelogging;

import android.Manifest;
import android.content.Intent;
import android.os.Build;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

@CapacitorPlugin(
    name = "Background",
    permissions = { @Permission(strings = { Manifest.permission.POST_NOTIFICATIONS }, alias = "notifications") }
)
public class BackgroundPlugin extends Plugin {
    private static BackgroundPlugin instance;
    /** Stop was pressed while the web page could not hear it (screen off). */
    private static boolean stopPending = false;

    @Override
    public void load() {
        instance = this;
    }

    /** The notification's Stop button: tell the app to stop reading. */
    static void stopReading() {
        stopPending = true;
        if (instance != null) instance.notifyListeners("stopReading", new JSObject());
    }

    @PluginMethod
    public void start(PluginCall call) {
        stopPending = false; // reading was switched on again
        Intent i = new Intent(getContext(), KeepAliveService.class);
        i.putExtra("title", call.getString("title", ""));
        i.putExtra("text", call.getString("text", ""));
        i.putExtra("big", call.getString("big", ""));
        i.putExtra("stop", call.getString("stop", "Stop"));
        ContextCompat.startForegroundService(getContext(), i);
        call.resolve();
    }

    /** True once if Stop was pressed in the notification. */
    @PluginMethod
    public void consumeStop(PluginCall call) {
        JSObject r = new JSObject();
        r.put("stopped", stopPending);
        stopPending = false;
        call.resolve(r);
    }

    @PluginMethod
    public void stop(PluginCall call) {
        getContext().stopService(new Intent(getContext(), KeepAliveService.class));
        call.resolve();
    }

    @PluginMethod
    public void checkNotifications(PluginCall call) {
        answer(call);
    }

    /** Android 13+: ask once to show the "reading is running" notification. */
    @PluginMethod
    public void requestNotifications(PluginCall call) {
        if (Build.VERSION.SDK_INT < 33 || getPermissionState("notifications") == PermissionState.GRANTED) {
            answer(call);
        } else {
            requestPermissionForAlias("notifications", call, "notificationsResult");
        }
    }

    @PermissionCallback
    private void notificationsResult(PluginCall call) {
        answer(call);
    }

    private void answer(PluginCall call) {
        JSObject r = new JSObject();
        r.put("granted", Build.VERSION.SDK_INT < 33 || getPermissionState("notifications") == PermissionState.GRANTED);
        call.resolve(r);
    }
}
