import type { Strings } from '../i18n/strings';

/** One whole lap as a single phrase for the background: commas, never dots ("17." is read "17th" in German). */
export const lapText = (pool: readonly number[]) => pool.map((n) => `${n},`).join(' ') + ' , ,';

/** Content of the "reading aloud" notification. */
export function notificationInfo(pool: readonly number[], t: Strings) {
  return {
    title: t.bgNotifTitle,
    text: pool.length ? t.bgNotifLast(pool[0]) : t.bgNotifIdle,
    big: pool.length ? t.bgNotifPool(pool.join(' · ')) : '',
    stop: t.bgNotifStop,
  };
}
