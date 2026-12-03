import { create } from 'zustand';
import { persist, createJSONStorage, type StateStorage } from 'zustand/middleware';
import { Preferences } from '@capacitor/preferences';
import { clampPoolSize, DEFAULT_POOL, type Spin } from './logic/pool';
import { isValidNumber } from './logic/roulette';
import { detectLang, STRINGS, type Lang } from './i18n/strings';

export interface Session {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  endedAt: number | null;
  poolSize: number;
  /** Practice sessions are never counted in the overall statistics. */
  practice: boolean;
  /** Who throws the ball in this session (e.g. "Werfer A"). Used to group the overall stats. */
  thrower?: string;
  spins: Spin[];
}

export type TextScale = 1 | 1.15 | 1.3;
export type Tab = 'play' | 'stats' | 'sessions' | 'settings';

export type Orientation = 'portrait' | 'landscape' | 'auto';

/** 'table' = 3 rows like the real roulette table, 'grid' = big buttons, 6 per row. */
export type KeypadLayout = 'table' | 'grid';

/** Reading speeds, slowest first. Index is stored. */
export const READ_RATES = [0.5, 0.7, 0.9, 1.1, 1.35] as const;

export interface Settings {
  lang: Lang;
  textScale: TextScale;
  haptics: boolean;
  keepAwake: boolean;
  defaultPoolSize: number;
  readAloud: boolean;
  /** Index into READ_RATES. */
  readSpeed: number;
  voiceInput: boolean;
  handsFree: boolean;
  orientation: Orientation;
  keypadLayout: KeypadLayout;
  /** Show the pool sorted 0-36 instead of newest first. */
  poolSort: boolean;
  /** Spot neighbour calls ("17 mit Nachbarn", 2·2) in the pool. */
  neighbourMode: boolean;
  /** The friendly explanation before a permission prompt was shown once. */
  askedBackground: boolean;
  askedMic: boolean;
  /** Thrower names to offer again when starting a session. */
  throwerNames: string[];
  /** How many hot and how many cold numbers the statistics show. */
  hotCount: number;
  /** The "how it works" guide was shown once. */
  seenIntro: boolean;
}

interface State {
  sessions: Session[];
  activeId: string | null;
  settings: Settings;
  tab: Tab;
  /** Session shown on the stats screen (null = active / latest). Not persisted. */
  viewSessionId: string | null;
  hydrated: boolean;

  setTab(tab: Tab): void;
  showSessionStats(id: string): void;
  startSession(opts: { name?: string; thrower?: string; poolSize: number; practice: boolean }): void;
  addSpin(n: number): void;
  undoSpin(): void;
  replaceLastSpin(n: number): void;
  deleteSpin(sessionId: string, index: number): void;
  setPoolSize(size: number): void;
  updateSession(id: string, patch: Partial<Pick<Session, 'name' | 'practice' | 'thrower'>>): void;
  endSession(): void;
  resumeSession(id: string): void;
  deleteSession(id: string): void;
  updateSettings(patch: Partial<Settings>): void;
  rememberThrower(name: string): void;
  forgetThrower(name: string): void;
  deleteAll(): void;
}

const prefsStorage: StateStorage = {
  getItem: async (key) => (await Preferences.get({ key })).value,
  setItem: async (key, value) => {
    await Preferences.set({ key, value });
  },
  removeItem: async (key) => {
    await Preferences.remove({ key });
  },
};

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export function formatDateTime(ts: number, lang: Lang): string {
  return new Date(ts).toLocaleString(lang === 'de' ? 'de-DE' : 'en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** Add a thrower name to the saved list (once). */
function remember(settings: Settings, name?: string): Settings {
  const n = name?.trim();
  return n && !settings.throwerNames.includes(n) ? { ...settings, throwerNames: [...settings.throwerNames, n] } : settings;
}

function patchActive(state: State, fn: (s: Session) => Session): Partial<State> {
  if (!state.activeId) return {};
  return {
    sessions: state.sessions.map((s) => (s.id === state.activeId ? { ...fn(s), updatedAt: Date.now() } : s)),
  };
}

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      sessions: [],
      activeId: null,
      settings: {
        lang: detectLang(),
        textScale: 1.15,
        haptics: true,
        keepAwake: true,
        defaultPoolSize: DEFAULT_POOL,
        readAloud: false,
        readSpeed: 1,
        voiceInput: false,
        handsFree: false,
        orientation: 'portrait',
        keypadLayout: 'table',
        poolSort: false,
        neighbourMode: true,
        hotCount: 8,
        throwerNames: [],
        askedBackground: false,
        askedMic: false,
        seenIntro: false,
      },
      tab: 'play',
      viewSessionId: null,
      hydrated: false,

      setTab: (tab) => set({ tab }),
      showSessionStats: (id) => set({ viewSessionId: id, tab: 'stats' }),

      startSession: ({ name, thrower, poolSize, practice }) => {
        const now = Date.now();
        const { lang } = get().settings;
        const session: Session = {
          id: uid(),
          name: name?.trim() || [thrower?.trim(), STRINGS[lang].defaultSessionName(formatDateTime(now, lang))].filter(Boolean).join(' · '),
          thrower: thrower?.trim() || undefined,
          createdAt: now,
          updatedAt: now,
          endedAt: null,
          poolSize: clampPoolSize(poolSize),
          practice,
          spins: [],
        };
        set((st) => ({
          settings: remember(st.settings, thrower),
          // Only one active session at a time: close the old one.
          sessions: [
            session,
            ...st.sessions.map((s) => (s.id === st.activeId && s.endedAt === null ? { ...s, endedAt: now } : s)),
          ],
          activeId: session.id,
          viewSessionId: null,
          tab: 'play',
        }));
      },

      addSpin: (n) => {
        if (!isValidNumber(n)) return;
        set((st) => patchActive(st, (s) => ({ ...s, spins: [...s.spins, { n, t: Date.now(), size: s.poolSize }] })));
      },

      replaceLastSpin: (n) => {
        if (!isValidNumber(n)) return;
        set((st) =>
          patchActive(st, (s) =>
            s.spins.length ? { ...s, spins: [...s.spins.slice(0, -1), { n, t: Date.now(), size: s.poolSize }] } : s,
          ),
        );
      },

      undoSpin: () => set((st) => patchActive(st, (s) => ({ ...s, spins: s.spins.slice(0, -1) }))),

      deleteSpin: (sessionId, index) =>
        set((st) => ({
          sessions: st.sessions.map((s) =>
            s.id === sessionId ? { ...s, spins: s.spins.filter((_, i) => i !== index), updatedAt: Date.now() } : s,
          ),
        })),

      setPoolSize: (size) => set((st) => patchActive(st, (s) => ({ ...s, poolSize: clampPoolSize(size) }))),

      updateSession: (id, patch) =>
        set((st) => ({
          sessions: st.sessions.map((s) =>
            s.id === id
              ? {
                  ...s,
                  ...patch,
                  name: patch.name !== undefined ? patch.name.trim() || s.name : s.name,
                  thrower: patch.thrower !== undefined ? patch.thrower.trim() || undefined : s.thrower,
                  updatedAt: Date.now(),
                }
              : s,
          ),
        })),

      endSession: () =>
        set((st) => ({
          ...patchActive(st, (s) => ({ ...s, endedAt: Date.now() })),
          activeId: null,
        })),

      resumeSession: (id) =>
        set((st) => {
          const now = Date.now();
          return {
            sessions: st.sessions.map((s) => {
              if (s.id === id) return { ...s, endedAt: null, updatedAt: now };
              if (s.id === st.activeId) return { ...s, endedAt: now };
              return s;
            }),
            activeId: id,
            tab: 'play',
          };
        }),

      deleteSession: (id) =>
        set((st) => ({
          sessions: st.sessions.filter((s) => s.id !== id),
          activeId: st.activeId === id ? null : st.activeId,
          viewSessionId: st.viewSessionId === id ? null : st.viewSessionId,
        })),

      updateSettings: (patch) =>
        set((st) => ({
          settings: {
            ...st.settings,
            ...patch,
            defaultPoolSize: clampPoolSize(patch.defaultPoolSize ?? st.settings.defaultPoolSize),
          },
        })),

      rememberThrower: (name) => set((st) => ({ settings: remember(st.settings, name) })),

      forgetThrower: (name) =>
        set((st) => ({ settings: { ...st.settings, throwerNames: st.settings.throwerNames.filter((n) => n !== name) } })),

      deleteAll: () => set({ sessions: [], activeId: null, viewSessionId: null }),
    }),
    {
      name: 'korbis-roulette-v1',
      version: 2,
      // v2: neighbour detection became "smart" (2·2 calls in the pool) – switch it on once.
      migrate: (persisted, version) => {
        const p = (persisted ?? {}) as { settings?: Partial<Settings> };
        if (version < 2 && p.settings) p.settings = { ...p.settings, neighbourMode: true };
        return p as unknown as State;
      },
      storage: createJSONStorage(() => prefsStorage),
      partialize: (st) => ({ sessions: st.sessions, activeId: st.activeId, settings: st.settings }),
      merge: (persisted, current) => sanitize(persisted, current),
      onRehydrateStorage: () => () => {
        useStore.setState({ hydrated: true });
      },
    },
  ),
);

/** Defensive load: never crash on old or damaged data. */
function sanitize(persisted: unknown, current: State): State {
  const p = (persisted ?? {}) as Partial<State>;
  const sessions = Array.isArray(p.sessions)
    ? p.sessions
        .filter((s): s is Session => !!s && typeof s.id === 'string')
        .map((s) => ({
          ...s,
          name: String(s.name ?? ''),
          poolSize: clampPoolSize(s.poolSize),
          practice: !!s.practice,
          thrower: typeof s.thrower === 'string' && s.thrower.trim() ? s.thrower.trim().slice(0, 30) : undefined,
          endedAt: s.endedAt ?? null,
          spins: Array.isArray(s.spins)
            ? s.spins
                .filter((x) => x && isValidNumber(x.n))
                .map((x) => ({ n: x.n, t: Number(x.t) || 0, size: clampPoolSize(x.size) }))
            : [],
        }))
    : [];
  const activeId = sessions.some((s) => s.id === p.activeId) ? (p.activeId as string) : null;
  return {
    ...current,
    sessions,
    activeId,
    settings: sanitizeSettings(
      {
        ...current.settings,
        ...(p.settings ?? {}),
        // v1.8 users (no saved list yet): take over the names they already used, once.
        throwerNames: [...(p.settings?.throwerNames ?? []), ...(p.settings?.throwerNames ? [] : sessions.map((s) => s.thrower ?? ''))],
      },
      current.settings,
    ),
  };
}

function sanitizeSettings(raw: Settings, d: Settings): Settings {
  // Drop settings from older versions (custom left/right neighbour counts).
  const { neighbourLeft: _l, neighbourRight: _r, neighbourCount: _c, ...s } = raw as Settings & Record<string, unknown>;
  return {
    ...s,
    lang: s.lang === 'en' ? 'en' : s.lang === 'de' ? 'de' : d.lang,
    readSpeed: Number.isInteger(s.readSpeed) && s.readSpeed >= 0 && s.readSpeed < READ_RATES.length ? s.readSpeed : d.readSpeed,
    orientation: ['portrait', 'landscape', 'auto'].includes(s.orientation) ? s.orientation : 'portrait',
    keypadLayout: s.keypadLayout === 'grid' ? 'grid' : 'table',
    readAloud: !!s.readAloud,
    poolSort: !!s.poolSort,
    voiceInput: !!s.voiceInput,
    handsFree: !!s.handsFree,
    neighbourMode: !!s.neighbourMode,
    hotCount: Number.isInteger(s.hotCount) && s.hotCount >= 3 && s.hotCount <= 18 ? s.hotCount : d.hotCount,
    throwerNames: [...new Set((Array.isArray(s.throwerNames) ? s.throwerNames : []).map((n) => String(n).trim().slice(0, 30)).filter(Boolean))],
    askedBackground: !!s.askedBackground,
    askedMic: !!s.askedMic,
    seenIntro: !!s.seenIntro,
  };
}

export const useActiveSession = () =>
  useStore((st) => st.sessions.find((s) => s.id === st.activeId) ?? null);

export const useT = () => STRINGS[useStore((st) => st.settings.lang)];
