import { TZDate } from '@date-fns/tz';
import { addDays, format, startOfWeek } from 'date-fns';
import { AppError } from './app-error.js';

const DATE_ONLY_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isDateOnlyString(value: string): boolean {
  return DATE_ONLY_REGEX.test(value);
}

export function getLocalDateString(date: Date, timeZone: string): string {
  const zoned = new TZDate(date.getTime(), timeZone);
  return format(zoned, 'yyyy-MM-dd');
}

export function addDaysToLocalDate(dateStr: string, days: number, timeZone: string): string {
  const { utcStart } = getUtcBoundsForLocalDate(dateStr, timeZone);
  const zoned = new TZDate(utcStart.getTime(), timeZone);
  const shifted = addDays(zoned, days);
  return format(shifted, 'yyyy-MM-dd');
}

export function getWeekStartDate(date: Date, timeZone: string, weekStartsOn: 0 | 1): string {
  const zoned = new TZDate(date.getTime(), timeZone);
  const weekStart = startOfWeek(zoned, { weekStartsOn });
  return format(weekStart, 'yyyy-MM-dd');
}

export function getDayLabel(dateStr: string, timeZone: string): string {
  const { utcStart } = getUtcBoundsForLocalDate(dateStr, timeZone);
  const zoned = new TZDate(utcStart.getTime(), timeZone);
  return format(zoned, 'EEE');
}

export function getUtcBoundsForLocalDate(
  dateStr: string,
  timeZone: string,
): { utcStart: Date; utcEnd: Date; localDate: string } {
  const match = DATE_ONLY_REGEX.exec(dateStr);
  if (!match) {
    throw new AppError(400, 'INVALID_DATE_RANGE', 'Date must use YYYY-MM-DD format');
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const startZoned = new TZDate(year, month - 1, day, 0, 0, 0, 0, timeZone);
  if (
    Number.isNaN(startZoned.getTime()) ||
    startZoned.getFullYear() !== year ||
    startZoned.getMonth() !== month - 1 ||
    startZoned.getDate() !== day
  ) {
    throw new AppError(400, 'INVALID_DATE_RANGE', `Invalid calendar date: ${dateStr}`);
  }

  const nextDayZoned = addDays(startZoned, 1);
  const endZoned = new TZDate(
    nextDayZoned.getFullYear(),
    nextDayZoned.getMonth(),
    nextDayZoned.getDate(),
    0,
    0,
    0,
    0,
    timeZone,
  );

  return {
    utcStart: new Date(startZoned.getTime()),
    utcEnd: new Date(endZoned.getTime()),
    localDate: dateStr,
  };
}

export function clipSessionSeconds(
  startedAt: Date,
  endedAt: Date | null,
  utcStart: Date,
  utcEnd: Date,
  now: Date = new Date(),
): number {
  const effectiveStart = Math.max(startedAt.getTime(), utcStart.getTime());
  const rawEnd = endedAt ? endedAt.getTime() : Math.min(now.getTime(), utcEnd.getTime());
  const effectiveEnd = Math.min(rawEnd, utcEnd.getTime());

  if (effectiveEnd <= effectiveStart) {
    return 0;
  }

  const diffMs = effectiveEnd - effectiveStart;
  return endedAt ? Math.round(diffMs / 1000) : Math.floor(diffMs / 1000);
}
