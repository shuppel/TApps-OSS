/**
 * Date utilities for Tempo
 *
 * IMPORTANT: These utilities use LOCAL time, not UTC.
 * Do NOT use toISOString().split('T')[0] for local dates as it returns UTC.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

/**
 * Get today's date in YYYY-MM-DD format using LOCAL timezone
 */
export function getLocalToday(): string {
  return formatLocalDate(new Date());
}

/**
 * Get tomorrow's date in YYYY-MM-DD format using LOCAL timezone
 */
export function getLocalTomorrow(): string {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  return formatLocalDate(tomorrow);
}

/**
 * Format a Date object to YYYY-MM-DD using LOCAL timezone
 *
 * WARNING: Do NOT use date.toISOString().split('T')[0] - that returns UTC date
 * which can be off by a day depending on timezone and time of day.
 */
export function formatLocalDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Parse a YYYY-MM-DD date string as LOCAL midnight (not UTC)
 *
 * WARNING: Do NOT use `new Date("2026-01-28")` directly - JavaScript interprets
 * this as UTC midnight, which becomes the PREVIOUS day in timezones behind UTC.
 *
 * Example of the bug this fixes:
 * - new Date("2026-01-28") creates 2026-01-28T00:00:00.000Z (UTC midnight)
 * - In US Eastern (UTC-5), this becomes 2026-01-27T19:00:00 (7 PM on Jan 27)
 * - So isToday() and isYesterday() would check against the wrong date
 *
 * @param dateString - Date in YYYY-MM-DD format
 * @returns Date object set to local midnight of the specified date
 */
export function parseLocalDate(dateString: string): Date {
  const [year, month, day] = dateString.split('-').map(Number);
  return new Date(year, month - 1, day);
}

/**
 * Parse a datetime-local string (YYYY-MM-DDTHH:mm) as LOCAL time
 *
 * The datetime-local input returns strings WITHOUT timezone info.
 * These should be interpreted as local time, not UTC.
 *
 * @param dateTimeString - DateTime in YYYY-MM-DDTHH:mm or ISO format
 * @returns Date object in local time
 */
export function parseLocalDateTime(dateTimeString: string): Date {
  if (!dateTimeString) {
    return new Date(NaN);
  }

  // If it's just a date (YYYY-MM-DD), parse as local midnight
  if (dateTimeString.length === 10) {
    return parseLocalDate(dateTimeString);
  }

  // If it ends with Z or has timezone offset, it's already UTC-aware
  if (dateTimeString.endsWith('Z') || /[+-]\d{2}:\d{2}$/.test(dateTimeString)) {
    return new Date(dateTimeString);
  }

  // datetime-local format: YYYY-MM-DDTHH:mm or YYYY-MM-DDTHH:mm:ss
  // Parse components and construct as local time
  const [datePart, timePart] = dateTimeString.split('T');
  const [year, month, day] = datePart.split('-').map(Number);
  const timeParts = timePart.split(':').map(Number);
  const hours = timeParts[0] || 0;
  const minutes = timeParts[1] || 0;
  const seconds = timeParts[2] || 0;

  return new Date(year, month - 1, day, hours, minutes, seconds);
}

/**
 * Format a Date object to local time string (e.g., "8:00 PM")
 *
 * @param date - Date object
 * @param options - Intl.DateTimeFormat options (defaults to hour and minute)
 * @returns Formatted time string in local timezone
 */
export function formatLocalTime(
  date: Date,
  options: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit' }
): string {
  return date.toLocaleTimeString('en-US', options);
}

/**
 * Get hours and minutes from a time string (HH:mm format)
 * Used for recurrence.time which is stored as "14:30" etc.
 *
 * @param timeString - Time in HH:mm format
 * @returns Object with hours and minutes as numbers
 */
export function parseTimeString(timeString: string): { hours: number; minutes: number } {
  const [hours, minutes] = timeString.split(':').map(Number);
  return { hours: hours || 0, minutes: minutes || 0 };
}

/**
 * Create a Date object for a specific date and time in LOCAL timezone
 *
 * @param dateString - Date in YYYY-MM-DD format
 * @param hours - Hour (0-23)
 * @param minutes - Minutes (0-59)
 * @returns Date object set to the specified local date and time
 */
export function createLocalDateTime(dateString: string, hours: number, minutes: number): Date {
  const [year, month, day] = dateString.split('-').map(Number);
  return new Date(year, month - 1, day, hours, minutes, 0, 0);
}

/**
 * Get the start of day (local midnight) for a given date
 *
 * @param date - Date object
 * @returns New Date object set to local midnight
 */
export function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}
