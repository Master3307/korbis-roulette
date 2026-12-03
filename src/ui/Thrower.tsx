import { useStore, useT, type Session } from '../store';

const LETTERS = ['A', 'B', 'C', 'D'];

/** Names of all throwers seen so far, in order of first use. */
export const throwersOf = (sessions: readonly Session[]) =>
  [...new Set(sessions.map((s) => s.thrower).filter((x): x is string => !!x))].reverse();

/** Suggested next thrower: the first "Werfer A/B/C/…" not used yet, else A. */
export function nextThrower(prefix: string, sessions: readonly Session[], current?: string) {
  const used = new Set(throwersOf(sessions));
  const names = ['A', 'B', 'C', 'D', 'E', 'F'].map((l) => `${prefix} ${l}`);
  const i = current ? names.indexOf(current) : -1;
  return [...names.slice(i + 1), ...names].find((n) => n !== current && !used.has(n)) ?? names[(i + 1) % names.length];
}

/** Big one-tap buttons for "who is throwing?" plus a free name field. Typed names are remembered. */
export function ThrowerPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const t = useT();
  const saved = useStore((s) => s.settings.throwerNames);
  const forget = useStore((s) => s.forgetThrower);
  const remember = useStore((s) => s.rememberThrower);
  const defaults = LETTERS.map((l) => `${t.throwerPrefix} ${l}`);
  const custom = saved.filter((n) => !defaults.includes(n));
  return (
    <div className="thrower-picker">
      <div className="thrower-chips">
        {[...defaults, ...custom].map((n) => (
          <span key={n} className="thrower-chip">
            <button className={`btn ${value === n ? 'btn-gold' : 'btn-plain'}`} aria-pressed={value === n} onClick={() => onChange(value === n ? '' : n)}>
              👤 {n}
            </button>
            {custom.includes(n) && (
              <button className="info-btn" aria-label={t.throwerForget(n)} onClick={() => forget(n)}>
                ✕
              </button>
            )}
          </span>
        ))}
      </div>
      <input className="input" value={value} maxLength={30} placeholder={t.throwerPlaceholder} onChange={(e) => onChange(e.target.value)} onBlur={() => remember(value)} />
    </div>
  );
}
