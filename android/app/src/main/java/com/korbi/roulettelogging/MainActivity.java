package com.korbi.roulettelogging;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(BackgroundPlugin.class);
        super.onCreate(savedInstanceState);
    }

    @Override
    public void onPause() {
        super.onPause();
        // Screen off: keep JS timers (read-aloud loop) running.
        if (getBridge() != null) getBridge().getWebView().resumeTimers();
    }
}
