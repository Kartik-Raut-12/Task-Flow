import { describe, expect, it } from 'vitest';
import {
  clipSessionSeconds,
  getLocalDateString,
  getUtcBoundsForLocalDate,
} from '../../src/utils/date-range.js';

describe('date-range timezone & midnight clipping helpers', () => {
  it('computes exact UTC bounds for Asia/Kolkata (+05:30)', () => {
    const { utcStart, utcEnd } = getUtcBoundsForLocalDate('2026-12-01', 'Asia/Kolkata');

    // 2026-12-01 00:00 IST == 2026-11-30 18:30 UTC
    expect(utcStart.toISOString()).toBe('2026-11-30T18:30:00.000Z');
    // 2026-12-02 00:00 IST == 2026-12-01 18:30 UTC
    expect(utcEnd.toISOString()).toBe('2026-12-01T18:30:00.000Z');
  });

  it('handles DST spring-forward 23-hour day in America/New_York', () => {
    // 2026-03-08 is US DST spring forward (EST -05:00 -> EDT -04:00)
    const { utcStart, utcEnd } = getUtcBoundsForLocalDate('2026-03-08', 'America/New_York');
    expect((utcEnd.getTime() - utcStart.getTime()) / 3600_000).toBe(23);
  });

  it('clips a midnight-crossing session across adjacent IST days', () => {
    const day1 = getUtcBoundsForLocalDate('2026-11-30', 'Asia/Kolkata');
    const day2 = getUtcBoundsForLocalDate('2026-12-01', 'Asia/Kolkata');

    // Session: 23:30 IST on Nov 30 -> 00:30 IST on Dec 1 (18:00Z -> 19:00Z)
    const startedAt = new Date('2026-11-30T18:00:00.000Z');
    const endedAt = new Date('2026-11-30T19:00:00.000Z');

    expect(clipSessionSeconds(startedAt, endedAt, day1.utcStart, day1.utcEnd)).toBe(1800);
    expect(clipSessionSeconds(startedAt, endedAt, day2.utcStart, day2.utcEnd)).toBe(1800);
  });

  it('resolves local calendar date string in configured timezone', () => {
    // 2026-11-30T20:00:00Z is already 2026-12-01 01:30 in Asia/Kolkata
    const utcInstant = new Date('2026-11-30T20:00:00.000Z');
    expect(getLocalDateString(utcInstant, 'UTC')).toBe('2026-11-30');
    expect(getLocalDateString(utcInstant, 'Asia/Kolkata')).toBe('2026-12-01');
  });
});
