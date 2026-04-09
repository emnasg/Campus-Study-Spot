import { describe, expect, it } from 'vitest';
import { CAMPUS_TIME_ZONE, toIsoTimestampInTimeZone } from '@/lib/utils/operating-hours';

describe('toIsoTimestampInTimeZone', () => {
  it('converts Halifax summer wall time to the expected UTC ISO timestamp', () => {
    const result = toIsoTimestampInTimeZone('2026-04-20', '10:00', CAMPUS_TIME_ZONE);
    expect(result).toBe('2026-04-20T13:00:00.000Z');
  });

  it('converts Halifax winter wall time to the expected UTC ISO timestamp', () => {
    const result = toIsoTimestampInTimeZone('2026-01-20', '10:00', CAMPUS_TIME_ZONE);
    expect(result).toBe('2026-01-20T14:00:00.000Z');
  });

  it('returns null for nonexistent wall times during DST spring-forward', () => {
    const result = toIsoTimestampInTimeZone('2026-03-08', '02:30', CAMPUS_TIME_ZONE);
    expect(result).toBeNull();
  });

  it('returns null for invalid date or time input', () => {
    expect(toIsoTimestampInTimeZone('2026-02-30', '10:00', CAMPUS_TIME_ZONE)).toBeNull();
    expect(toIsoTimestampInTimeZone('2026-04-20', '24:00', CAMPUS_TIME_ZONE)).toBeNull();
  });
});
