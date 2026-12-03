import { useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import { STRINGS } from './i18n/strings';
import { App as CapApp } from '@capacitor/app';
import { useStore, useT, type Tab } from './store';
import { confirmDialog, DialogHost, useDialogs } from './ui/dialog';
import { IconPlay, IconSessions, IconSettings, IconStats } from './ui/icons';
import { PlayScreen } from './screens/PlayScreen';
import { StatsScreen } from './screens/StatsScreen';
import { SessionsScreen } from './screens/SessionsScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { analyzeSpins } from './logic/pool';
import { applyBackground, notificationsAllowed, onStopReading, applyKeepAwake, applyOrientation, setupStatusBar, tapFeedback } from './native';
import { initVoiceControl, registerVoiceHelp, setAppVisible } from './voiceControl';
import { openVoiceHelpSheet } from './ui/VoiceUi';
import { openHowTo } from './ui/Extras';

export function App() {
  const t = useT();
  const hydrated = useStore((s) => s.hydrated);
  const tab = useStore((s) => s.tab);
  const setTab = useStore((s) => s.setTab);
  const textScale = useStore((s) => s.settings.textScale);
  const keepAwake = useStore((s) => s.settings.keepAwake);
  const readAloud = useStore((s) => s.settings.readAloud && s.activeId !== null);
  const lang = useStore((s) => s.settings.lang);
  const orientation = useStore((s) => s.settings.orientation);

  useEffect(() => {
    applyOrientation(orientation);
  }, [orientation]);

  useEffect(() => {
    if (!hydrated) return;
    registerVoiceHelp(openVoiceHelpSheet);
    initVoiceControl();
    if (!useStore.getState().settings.seenIntro) {
      openHowTo();
      useStore.getState().updateSettings({ seenIntro: true });
    }
  }, [hydrated]);

  useEffect(() => {
    document.documentElement.style.fontSize = `${16 * textScale}px`;
  }, [textScale]);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    applyKeepAwake(keepAwake);
  }, [keepAwake]);

  // Spin count renews the service's wake lock (it times out after 4 h of no play).
  const spinCount = useStore((s) => s.sessions.find((x) => x.id === s.activeId)?.spins.length ?? 0);
  useEffect(() => {
    (async () => {
      const st = useStore.getState();
      let ask = false;
      // First time: explain in plain words, then let Android ask (notification permission).
      if (readAloud && !st.settings.askedBackground && Capacitor.isNativePlatform() && !(await notificationsAllowed())) {
        st.updateSettings({ askedBackground: true });
        const t = STRINGS[st.settings.lang];
        ask = await confirmDialog({ title: t.bgPermTitle, message: t.bgPermMsg, confirmLabel: t.permOk, cancelLabel: t.permLater });
      }
      const t = STRINGS[st.settings.lang];
      const s = st.sessions.find((x) => x.id === st.activeId);
      const pool = s ? analyzeSpins(s.spins).recency.slice(0, s.poolSize) : [];
      applyBackground(
        readAloud,
        { title: t.bgNotifTitle, text: pool.length ? t.bgNotifLast(pool[0]) : t.bgNotifIdle, big: pool.length ? t.bgNotifPool(pool.join(' · ')) : '', stop: t.bgNotifStop },
        ask,
      );
    })();
  }, [readAloud, spinCount]);

  useEffect(() => {
    const stop = onStopReading(() => useStore.getState().updateSettings({ readAloud: false }));
    return () => void stop.then((h) => h?.remove());
  }, []);

  useEffect(() => {
    setupStatusBar();
    const sub = CapApp.addListener('backButton', () => {
      if (useDialogs.getState().closeTop()) return;
      const st = useStore.getState();
      if (st.tab !== 'play') {
        st.setTab('play');
        return;
      }
      CapApp.minimizeApp();
    });
    const state = CapApp.addListener('appStateChange', ({ isActive }) => setAppVisible(isActive));
    const onVis = () => setAppVisible(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', onVis);
    return () => {
      sub.then((h) => h.remove());
      state.then((h) => h.remove());
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  if (!hydrated) {
    return (
      <div className="splash">
        <div className="brand-title">Korbi's Roulette</div>
      </div>
    );
  }

  const tabs: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: 'play', label: t.tabPlay, icon: <IconPlay /> },
    { id: 'stats', label: t.tabStats, icon: <IconStats /> },
    { id: 'sessions', label: t.tabSessions, icon: <IconSessions /> },
    { id: 'settings', label: t.tabSettings, icon: <IconSettings /> },
  ];

  return (
    <div className="app">
      <main className="main">
        {tab === 'play' && <PlayScreen />}
        {tab === 'stats' && <StatsScreen />}
        {tab === 'sessions' && <SessionsScreen />}
        {tab === 'settings' && <SettingsScreen />}
      </main>
      <nav className="tabbar">
        {tabs.map((x) => (
          <button
            key={x.id}
            className={`tab ${tab === x.id ? 'tab-on' : ''}`}
            onClick={() => {
              tapFeedback();
              if (x.id === 'stats' && tab !== 'stats') useStore.setState({ viewSessionId: null });
              setTab(x.id);
            }}
          >
            {x.icon}
            <span>{x.label}</span>
          </button>
        ))}
      </nav>
      <DialogHost />
    </div>
  );
}
