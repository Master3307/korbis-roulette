import { Capacitor, registerPlugin } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { KeepAwake } from '@capacitor-community/keep-awake';
import { StatusBar, Style } from '@capacitor/status-bar';
import { ScreenOrientation } from '@capacitor/screen-orientation';
import { useStore, type Orientation } from './store';

const isNative = Capacitor.isNativePlatform();

export function tapFeedback(strong = false) {
  if (!useStore.getState().settings.haptics) return;
  if (isNative) {
    Haptics.impact({ style: strong ? ImpactStyle.Medium : ImpactStyle.Light }).catch(() => {});
  } else if ('vibrate' in navigator) {
    navigator.vibrate?.(strong ? 30 : 12);
  }
}

export async function applyKeepAwake(on: boolean) {
  if (!isNative) return;
  try {
    if (on) await KeepAwake.keepAwake();
    else await KeepAwake.allowSleep();
  } catch {
    /* not critical */
  }
}

export async function setupStatusBar() {
  if (!isNative) return;
  try {
    await StatusBar.setStyle({ style: Style.Dark });
    await StatusBar.setBackgroundColor({ color: '#072a18' });
    await StatusBar.setOverlaysWebView({ overlay: false });
  } catch {
    /* not critical */
  }
}

export async function applyOrientation(mode: Orientation) {
  if (!isNative) return;
  try {
    if (mode === 'auto') await ScreenOrientation.unlock();
    else await ScreenOrientation.lock({ orientation: mode });
  } catch {
    /* not critical */
  }
}

const Background = registerPlugin<{ start(): Promise<void>; stop(): Promise<void>; requestNotifications(): Promise<{ granted: boolean }> }>('Background');

/** Foreground service so read-aloud keeps going with the screen off. */
export async function applyBackground(on: boolean, askNotifications = false) {
  if (!isNative) return;
  try {
    if (on) {
      if (askNotifications) await Background.requestNotifications(); // Android 13+; the service runs even if denied
      await Background.start();
    }
    else await Background.stop();
  } catch {
    /* not critical */
  }
}
