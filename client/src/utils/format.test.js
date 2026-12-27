import { STATUS_INFO, shortDate, todayInZone } from './format.js';

describe('todayInZone', () => {
  beforeAll(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-12T20:00:00Z'));
  });
  afterAll(() => vi.useRealTimers());

  test('the same instant is a different calendar day in different zones', () => {
    expect(todayInZone('Asia/Kolkata')).toBe('2026-12-13');
    expect(todayInZone('Pacific/Pago_Pago')).toBe('2026-12-12');
  });

  test('always returns YYYY-MM-DD', () => {
    expect(todayInZone('America/New_York')).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  test('falls back instead of throwing for an invalid zone', () => {
    expect(todayInZone('Mars/Base')).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe('shortDate', () => {
  test('drops the year', () => {
    expect(shortDate('2026-12-13')).toBe('12-13');
  });
});

describe('STATUS_INFO', () => {
  test('has a label, tone and explanation for every status the server can return', () => {
    ['low', 'optimal', 'caution', 'high', 'insufficient_data', 'no_recent_load'].forEach((s) => {
      expect(STATUS_INFO[s]).toBeDefined();
      expect(STATUS_INFO[s].label).toBeTruthy();
      expect(STATUS_INFO[s].tone).toBeTruthy();
      expect(STATUS_INFO[s].text).toBeTruthy();
    });
  });
});
