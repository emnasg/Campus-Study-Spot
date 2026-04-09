export const CAMPUS_TIME_ZONE = 'America/Halifax';

const timeFormatterCache = new Map<string, Intl.DateTimeFormat>();
const dateFormatterCache = new Map<string, Intl.DateTimeFormat>();
const dateTimeFormatterCache = new Map<string, Intl.DateTimeFormat>();

interface DateParts {
  year: number;
  month: number;
  day: number;
}

interface DateTimeParts extends DateParts {
  hour: number;
  minute: number;
  second: number;
}

function getTimeFormatter(timeZone: string): Intl.DateTimeFormat {
  const existing = timeFormatterCache.get(timeZone);
  if (existing) {
    return existing;
  }

  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  timeFormatterCache.set(timeZone, formatter);
  return formatter;
}

function getDateFormatter(timeZone: string): Intl.DateTimeFormat {
  const existing = dateFormatterCache.get(timeZone);
  if (existing) {
    return existing;
  }

  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });

  dateFormatterCache.set(timeZone, formatter);
  return formatter;
}

function getDateTimeFormatter(timeZone: string): Intl.DateTimeFormat {
  const existing = dateTimeFormatterCache.get(timeZone);
  if (existing) {
    return existing;
  }

  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  dateTimeFormatterCache.set(timeZone, formatter);
  return formatter;
}

function parseDateParts(dateValue: string): DateParts | null {
  const match = dateValue.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const normalizedDate = new Date(Date.UTC(year, month - 1, day));

  if (
    Number.isNaN(normalizedDate.getTime()) ||
    normalizedDate.getUTCFullYear() !== year ||
    normalizedDate.getUTCMonth() !== month - 1 ||
    normalizedDate.getUTCDate() !== day
  ) {
    return null;
  }

  return { year, month, day };
}

function parseTimeParts(
  timeValue: string
): Pick<DateTimeParts, 'hour' | 'minute' | 'second'> | null {
  const normalized = normalizeTimeToSeconds(timeValue);
  if (!normalized) {
    return null;
  }

  const [hourRaw, minuteRaw, secondRaw] = normalized.split(':');
  return {
    hour: Number(hourRaw),
    minute: Number(minuteRaw),
    second: Number(secondRaw),
  };
}

function getDateTimePartsInTimeZone(date: Date, timeZone: string): DateTimeParts {
  const parts = getDateTimeFormatter(timeZone).formatToParts(date);

  return {
    year: Number(parts.find((part) => part.type === 'year')?.value ?? '0'),
    month: Number(parts.find((part) => part.type === 'month')?.value ?? '1'),
    day: Number(parts.find((part) => part.type === 'day')?.value ?? '1'),
    hour: Number(parts.find((part) => part.type === 'hour')?.value ?? '0'),
    minute: Number(parts.find((part) => part.type === 'minute')?.value ?? '0'),
    second: Number(parts.find((part) => part.type === 'second')?.value ?? '0'),
  };
}

function toUtcMs(parts: DateTimeParts): number {
  return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
}

function areDateTimePartsEqual(left: DateTimeParts, right: DateTimeParts): boolean {
  return (
    left.year === right.year &&
    left.month === right.month &&
    left.day === right.day &&
    left.hour === right.hour &&
    left.minute === right.minute &&
    left.second === right.second
  );
}

export function normalizeTimeToSeconds(timeValue: string): string | null {
  const trimmed = timeValue.trim();
  const match = trimmed.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);

  if (!match) {
    return null;
  }

  const hour = Number(match[1]);
  const minute = Number(match[2]);
  const second = Number(match[3] ?? '0');

  if (!Number.isInteger(hour) || !Number.isInteger(minute) || !Number.isInteger(second)) {
    return null;
  }

  if (hour < 0 || hour > 23 || minute < 0 || minute > 59 || second < 0 || second > 59) {
    return null;
  }

  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:${String(second).padStart(2, '0')}`;
}

export function formatTimeForDisplay(timeValue: string): string {
  const normalized = normalizeTimeToSeconds(timeValue);
  if (!normalized) {
    return timeValue;
  }

  const [hoursRaw, minutesRaw] = normalized.split(':');
  const hours = Number(hoursRaw);
  const minutes = Number(minutesRaw);
  const period = hours >= 12 ? 'PM' : 'AM';
  const twelveHour = hours % 12 === 0 ? 12 : hours % 12;

  return `${twelveHour}:${String(minutes).padStart(2, '0')} ${period}`;
}

export function formatOperatingWindowForDisplay(openFrom: string, openUntil: string): string {
  return `${formatTimeForDisplay(openFrom)} - ${formatTimeForDisplay(openUntil)}`;
}

function timeToSeconds(timeValue: string): number | null {
  const normalized = normalizeTimeToSeconds(timeValue);
  if (!normalized) {
    return null;
  }

  const [hours, minutes, seconds] = normalized.split(':').map((value) => Number(value));
  return hours * 3600 + minutes * 60 + seconds;
}

export function getTimeInTimeZone(date: Date, timeZone = CAMPUS_TIME_ZONE): string {
  const parts = getTimeFormatter(timeZone).formatToParts(date);
  const hour = parts.find((part) => part.type === 'hour')?.value ?? '00';
  const minute = parts.find((part) => part.type === 'minute')?.value ?? '00';
  const second = parts.find((part) => part.type === 'second')?.value ?? '00';
  return `${hour}:${minute}:${second}`;
}

export function getDateInTimeZone(date: Date, timeZone = CAMPUS_TIME_ZONE): string {
  const parts = getDateFormatter(timeZone).formatToParts(date);
  const year = parts.find((part) => part.type === 'year')?.value ?? '0000';
  const month = parts.find((part) => part.type === 'month')?.value ?? '01';
  const day = parts.find((part) => part.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

export function toIsoTimestampInTimeZone(
  dateValue: string,
  timeValue: string,
  timeZone = CAMPUS_TIME_ZONE
): string | null {
  const dateParts = parseDateParts(dateValue);
  const timeParts = parseTimeParts(timeValue);

  if (!dateParts || !timeParts) {
    return null;
  }

  const target: DateTimeParts = {
    ...dateParts,
    ...timeParts,
  };

  // Start with the wall-clock components interpreted as UTC, then iteratively
  // adjust until the formatted timezone components match the target time.
  let utcMs = toUtcMs(target);

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const currentInZone = getDateTimePartsInTimeZone(new Date(utcMs), timeZone);
    const offsetMs = toUtcMs(target) - toUtcMs(currentInZone);

    if (offsetMs === 0) {
      break;
    }

    utcMs += offsetMs;
  }

  const finalInZone = getDateTimePartsInTimeZone(new Date(utcMs), timeZone);
  if (!areDateTimePartsEqual(finalInZone, target)) {
    return null;
  }

  return new Date(utcMs).toISOString();
}

export function isTimeWithinOperatingHours(
  timeValue: string,
  openFrom: string,
  openUntil: string
): boolean {
  const targetSeconds = timeToSeconds(timeValue);
  const openFromSeconds = timeToSeconds(openFrom);
  const openUntilSeconds = timeToSeconds(openUntil);

  if (
    targetSeconds === null ||
    openFromSeconds === null ||
    openUntilSeconds === null ||
    openFromSeconds >= openUntilSeconds
  ) {
    return false;
  }

  return targetSeconds >= openFromSeconds && targetSeconds <= openUntilSeconds;
}

export function isWithinOperatingHoursNow(
  openFrom: string,
  openUntil: string,
  now = new Date(),
  timeZone = CAMPUS_TIME_ZONE
): boolean {
  return isTimeWithinOperatingHours(getTimeInTimeZone(now, timeZone), openFrom, openUntil);
}

export function isBookingWindowWithinOperatingHours(
  startTimeIso: string,
  endTimeIso: string,
  openFrom: string,
  openUntil: string,
  timeZone = CAMPUS_TIME_ZONE
): boolean {
  const start = new Date(startTimeIso);
  const end = new Date(endTimeIso);

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return false;
  }

  const startDate = getDateInTimeZone(start, timeZone);
  const endDate = getDateInTimeZone(end, timeZone);

  if (startDate !== endDate) {
    return false;
  }

  const startTime = getTimeInTimeZone(start, timeZone);
  const endTime = getTimeInTimeZone(end, timeZone);

  return (
    isTimeWithinOperatingHours(startTime, openFrom, openUntil) &&
    isTimeWithinOperatingHours(endTime, openFrom, openUntil)
  );
}
