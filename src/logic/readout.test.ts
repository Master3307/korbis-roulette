import { lapText, notificationInfo } from './readout';
import { STRINGS } from '../i18n/strings';

describe('readout', () => {
  it('lap text has no dots after numbers (German would say "17th")', () => {
    expect(lapText([17, 5, 0])).toBe('17, 5, 0, , ,');
    expect(lapText([17, 5, 0])).not.toMatch(/\d\./);
  });

  it('notification shows the newest number first and the whole pool', () => {
    const n = notificationInfo([17, 5, 23], STRINGS.de);
    expect(n.text).toBe('Zuletzt gefallen: 17');
    expect(n.big).toContain('17 · 5 · 23');
  });

  it('notification still has a text with an empty pool', () => {
    const n = notificationInfo([], STRINGS.en);
    expect(n.text.length).toBeGreaterThan(3);
    expect(n.big).toBe('');
  });
});
