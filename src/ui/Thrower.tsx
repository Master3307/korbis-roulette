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

/** Big one-tap buttons for "who is throwing?" plus a free name field. */
export function ThrowerPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const t = useT();
  const sessions = useStore((s) => s.sessions);
  const names = [...new Set([...LETTERS.map((l) => `${t.throwerPrefix} ${l}`), ...throwersOf(sessions)])];
  return (
    <div className="thrower-picker">
      <div className="thrower-chips">
        {names.map((n) => (
          <button key={n} className={`btn ${value === n ? 'btn-gold' : 'btn-plain'}`} aria-pressed={value === n} onClick={() => onChange(value === n ? '' : n)}>
            👤 {n}
          </button>
        ))}
      </div>
      <input className="input" value={value} maxLength={30} placeholder={t.throwerPlaceholder} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}
