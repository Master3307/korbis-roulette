import { useMemo, useState } from 'react';
import { analyzeSpins, displayPool, MAX_POOL, MIN_POOL } from '../logic/pool';
import { colorOf } from '../logic/roulette';
import { useActiveSession, useStore, useT, type KeypadLayout, type Session } from '../store';
import { tapFeedback } from '../native';
import { Chip, Segmented, Stepper, Toggle } from '../ui/components';
import { Keypad } from '../ui/Keypad';
import { confirmDialog, openDialog, Sheet } from '../ui/dialog';
import { IconMenu, IconUndo } from '../ui/icons';
import { NewSession } from './NewSession';
import { MicButton, ReadToggleButton, VoiceBanner, openVoiceHelpSheet } from '../ui/VoiceUi';
import { useVoiceUi } from '../voiceControl';
import { nbColor, NeighbourStrip, openHowTo, openNeighbourSheet } from '../ui/Extras';
import { neighbourPlan } from '../logic/neighbours';
import { nextThrower, ThrowerPicker } from '../ui/Thrower';
import { EditSessionSheet } from './SessionsScreen';

export function PlayScreen() {
  const session = useActiveSession();
  if (!session) return <NewSession />;
  return <ActivePlay session={session} />;
}

function ActivePlay({ session }: { session: Session }) {
  const t = useT();
  const addSpin = useStore((s) => s.addSpin);
  const undoSpin = useStore((s) => s.undoSpin);
  const voiceInput = useStore((s) => s.settings.voiceInput);
  const neighbourMode = useStore((s) => s.settings.neighbourMode);
  const keypadLayout = useStore((s) => s.settings.keypadLayout);
  const poolSort = useStore((s) => s.settings.poolSort);
  const updateSettings = useStore((s) => s.updateSettings);
  const readingIndex = useVoiceUi((s) => s.readingIndex);

  const { pool, counts, lastStep } = useMemo(() => {
    const a = analyzeSpins(session.spins);
    const counts = Array(37).fill(0) as number[];
    for (const s of session.spins) counts[s.n]++;
    return { pool: a.recency.slice(0, session.poolSize), counts, lastStep: a.steps.at(-1) ?? null };
  }, [session.spins, session.poolSize]);

  const inPool = new Set(pool);
  const shown = displayPool(pool, poolSort);
  const nbPlan = useMemo(() => (neighbourMode ? neighbourPlan(pool) : null), [neighbourMode, pool]);
  const full = pool.length >= session.poolSize;

  const press = (n: number) => {
    const willDrop = !inPool.has(n) && full;
    tapFeedback(willDrop);
    addSpin(n);
  };

  return (
    <div className={`screen play kp-mode-${keypadLayout} ${session.poolSize > 24 ? 'play-big-pool' : ''} ${neighbourMode ? 'play-nb' : ''}`}>
      <header className="play-head">
        <div className="play-head-text">
          <VoiceBanner />
          <div className="play-name">{session.name}</div>
          <button className="play-thrower" onClick={() => openThrowerChange(session.id)}>
            👤 {session.thrower ?? t.throwerNone} · <b>{t.throwerChange}</b>
          </button>
          <div className="play-meta">
            {t.spin} <b>{session.spins.length}</b> ·{' '}
            <b>
              {pool.length}/{session.poolSize}
            </b>
          </div>
        </div>
        <ReadToggleButton />
        {voiceInput && <MicButton />}
        <button className="icon-btn" onClick={() => openSessionMenu(session)} aria-label={t.menu}>
          <IconMenu />
          <span>{t.menu}</span>
        </button>
      </header>
      {session.practice && <div className="practice-badge">{t.practiceBadge}</div>}

      <div className={`result ${lastStep ? `result-${lastStep.outcome.kind}` : ''}`}>
        {lastStep ? (
          <>
            <Chip n={lastStep.spin.n} size="lg" className="pop" key={session.spins.length} />
            <div className="result-text">
              <div className="result-main">{lastStep.outcome.kind === 'hit' ? t.resultHit : t.resultNew}</div>
              {lastStep.outcome.kind === 'hit' ? (
                <div className="result-sub">{t.resultHitSub(lastStep.outcome.fromSlot)}</div>
              ) : lastStep.outcome.dropped !== null ? (
                <div className="result-drop">
                  <Chip n={lastStep.outcome.dropped} size="sm" /> {t.resultDropped(lastStep.outcome.dropped)}
                </div>
              ) : (
                <div className="result-sub">{t.resultNewSub}</div>
              )}
            </div>
          </>
        ) : (
          <div className="result-text">
            <div className="result-main muted">{t.nothingYet}</div>
          </div>
        )}
        <button
          className="undo-btn"
          disabled={!session.spins.length}
          onClick={() => {
            tapFeedback();
            undoSpin();
          }}
        >
          <IconUndo />
          <span>{t.undo}</span>
        </button>
      </div>

      <section className="pool" aria-label={t.pool}>
        <div className="pool-head">
          <span className="pool-title">{t.poolTitle(session.poolSize)}</span>
          <div className="sort-pill" role="group" aria-label={t.sortLabel}>
            {([false, true] as const).map((v) => (
              <button
                key={String(v)}
                className={poolSort === v ? 'sort-on' : ''}
                aria-pressed={poolSort === v}
                onClick={() => {
                  tapFeedback();
                  updateSettings({ poolSort: v });
                }}
              >
                {v ? t.sortAsc : t.sortNewest}
              </button>
            ))}
          </div>
          <span className="pool-hint">{poolSort ? t.poolHintSorted : t.poolHint}</span>
        </div>
        <div className="pool-grid">
          {Array.from({ length: session.poolSize }, (_, i) => {
            const slot = shown[i];
            const n = slot?.n;
            const rank = slot ? slot.rank : i;
            const isNextOut = full && rank === session.poolSize - 1;
            const call = n === undefined ? undefined : nbPlan?.coveredBy.get(n);
            const isCenter = call !== undefined && nbPlan!.calls[call].center === n;
            return (
              <div
                key={poolSort && n !== undefined ? `n${n}` : i}
                className={`slot ${n === undefined ? 'slot-empty' : `slot-${colorOf(n)}`} ${isNextOut ? 'slot-out' : ''} ${rank === 0 && n !== undefined ? 'slot-top' : ''} ${readingIndex === i ? 'slot-reading' : ''} ${call !== undefined ? 'slot-nb' : ''}`}
                style={call !== undefined ? ({ '--nb-c': nbColor(call) } as React.CSSProperties) : undefined}
              >
                {isCenter && <span className="slot-nb-star" aria-hidden>★</span>}
                <span className="slot-pos">{rank + 1}</span>
                {n === undefined ? (
                  <span className="slot-free">{t.empty}</span>
                ) : (
                  <>
                    <span className="slot-num" key={rank === 0 ? `${n}-${session.spins.length}` : n}>
                      {n}
                    </span>
                    <span className="slot-count">
                      {t.timesShort}
                      {counts[n]}
                    </span>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className="keypad" aria-label={t.tapNumber}>
        {neighbourMode ? (
          <NeighbourStrip pool={pool} />
        ) : (
          <div className="keypad-label">
            <span>{t.tapNumber}</span>
            <span className="legend-pool">
              <i className="dot" /> {t.inPoolLegend}
            </span>
          </div>
        )}
        <Keypad layout={keypadLayout} inPool={inPool} onPress={press} />
      </section>
    </div>
  );
}

function openThrowerChange(sessionId: string) {
  openDialog((close) => <ThrowerChangeSheet sessionId={sessionId} close={close} />);
}

/** "Next thrower": ends this session and starts a fresh one with the same settings. */
function ThrowerChangeSheet({ sessionId, close }: { sessionId: string; close: () => void }) {
  const t = useT();
  const sessions = useStore((s) => s.sessions);
  const session = sessions.find((x) => x.id === sessionId);
  const startSession = useStore((s) => s.startSession);
  const [name, setName] = useState(() => nextThrower(t.throwerPrefix, sessions, session?.thrower));
  if (!session) return null;
  return (
    <Sheet title={t.throwerChange}>
      <ThrowerPicker value={name} onChange={setName} />
      <p className="hint">{t.throwerChangeHint}</p>
      <button
        className="btn btn-gold btn-xl"
        disabled={!name.trim()}
        onClick={() => {
          startSession({ thrower: name, poolSize: session.poolSize, practice: session.practice });
          close();
        }}
      >
        ▶ {t.throwerContinue(name.trim())}
      </button>
      <button className="btn btn-plain btn-lg" onClick={close}>
        {t.cancel}
      </button>
    </Sheet>
  );
}

function openSessionMenu(session: Session) {
  openDialog((close) => <SessionMenu sessionId={session.id} close={close} />);
}

function SessionMenu({ sessionId, close }: { sessionId: string; close: () => void }) {
  const t = useT();
  const session = useStore((s) => s.sessions.find((x) => x.id === sessionId));
  const setPoolSize = useStore((s) => s.setPoolSize);
  const updateSession = useStore((s) => s.updateSession);
  const endSession = useStore((s) => s.endSession);
  const settings = useStore((s) => s.settings);
  const updateSettings = useStore((s) => s.updateSettings);
  if (!session) return null;
  return (
    <Sheet title={session.name}>
      <div className="sheet-section">
        <div className="field-label">{t.changePoolSize}</div>
        <Stepper value={session.poolSize} onChange={setPoolSize} min={MIN_POOL} max={MAX_POOL} presets={[12, 18, 24, 30]} />
      </div>
      <div className="sheet-section">
        <div className="field-label">👤 {t.throwerLabel}</div>
        <ThrowerPicker value={session.thrower ?? ''} onChange={(thrower) => updateSession(session.id, { thrower })} />
      </div>
      <Toggle
        checked={session.practice}
        onChange={(v) => updateSession(session.id, { practice: v })}
        label={t.practiceMode}
        hint={t.practiceModeHint}
      />
      <Toggle checked={settings.readAloud} onChange={(v) => updateSettings({ readAloud: v })} label={t.readAloud} hint={t.readAloudHint} />
      <Toggle checked={settings.voiceInput} onChange={(v) => updateSettings({ voiceInput: v })} label={t.voiceInput} hint={t.voiceInputHint} />
      <div className="sheet-section">
        <div className="field-label">{t.keypadLayout}</div>
        <Segmented<KeypadLayout>
          value={settings.keypadLayout}
          onChange={(keypadLayout) => updateSettings({ keypadLayout })}
          options={[
            { value: 'table', label: t.keypadTable },
            { value: 'grid', label: t.keypadGrid },
          ]}
        />
      </div>
      <Toggle checked={settings.neighbourMode} onChange={(v) => updateSettings({ neighbourMode: v })} label={`🎯 ${t.nbMode}`} hint={t.nbModeHint} />
      <div className="sheet-buttons">
        {settings.neighbourMode && (
          <button
            className="btn btn-plain btn-lg"
            onClick={() => {
              close();
              openNeighbourSheet();
            }}
          >
            🎯 {t.nbSheetTitle}
          </button>
        )}
        <button
          className="btn btn-plain btn-lg"
          onClick={() => {
            close();
            openHowTo();
          }}
        >
          ❔ {t.howButton}
        </button>
        {settings.voiceInput && (
          <button
            className="btn btn-plain btn-lg"
            onClick={() => {
              close();
              openVoiceHelpSheet();
            }}
          >
            🎤 {t.voiceHelp}
          </button>
        )}
        <button
          className="btn btn-plain btn-lg"
          onClick={() => {
            close();
            openDialog((c) => <EditSessionSheet sessionId={session.id} close={c} />);
          }}
        >
          ✎ {t.rename}
        </button>
        <button
          className="btn btn-danger btn-lg"
          onClick={async () => {
            close();
            const ok = await confirmDialog({
              title: t.endSession,
              message: t.endSessionConfirm,
              confirmLabel: t.endSession,
              cancelLabel: t.cancel,
              danger: true,
            });
            if (ok) endSession();
          }}
        >
          ■ {t.endSession}
        </button>
        <button className="btn btn-gold btn-lg" onClick={close}>
          {t.ok}
        </button>
      </div>
    </Sheet>
  );
}
