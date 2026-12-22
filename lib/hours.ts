import type {
  DayOfWeek,
  Location,
  LocationHours,
  OpeningDay,
  OpeningPeriod,
  SpecialHour,
} from "@/lib/types";

type HoursSource = { hours: LocationHours };

const WEEK: DayOfWeek[] = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

export type OpenStatus = {
  state: "open" | "closed" | "temporary";
  label: string;
  detail: string;
  tone: "open" | "closed" | "notice";
  todayHours: string;
  specialNote?: string;
};

export function minutesFromTime(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

export function formatTime(time: string): string {
  if (time === "00:00") return "midnight";
  const [hours, minutes] = time.split(":").map(Number);
  const period = hours >= 12 ? "pm" : "am";
  const displayHour = hours % 12 || 12;
  return `${displayHour}:${String(minutes).padStart(2, "0")} ${period}`;
}

export function formatPeriod(period: OpeningPeriod): string {
  return `${formatTime(period.opens)} – ${formatTime(period.closes)}`;
}

export function formatPeriods(periods: OpeningPeriod[]): string {
  return periods.map(formatPeriod).join(" · ");
}

export function formatOpeningDay(day: OpeningDay): string {
  if (day.closed || day.periods.length === 0) return "Closed";
  return formatPeriods(day.periods);
}

export function previousDay(day: DayOfWeek): DayOfWeek {
  const index = WEEK.indexOf(day);
  return WEEK[(index + WEEK.length - 1) % WEEK.length];
}

export function addDaysToDateKey(dateKey: string, days: number): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days, 12, 0, 0));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(
    date.getUTCDate(),
  ).padStart(2, "0")}`;
}

export function dayOfWeekFromDateKey(dateKey: string): DayOfWeek {
  const [year, month, day] = dateKey.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  const jsDay = date.getUTCDay();
  return WEEK[(jsDay + 6) % 7];
}

export type ZonedNow = {
  dateKey: string;
  day: DayOfWeek;
  minutes: number;
};

export function getZonedNow(
  timezone: string,
  now: Date = new Date(),
): ZonedNow {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    weekday: "long",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);

  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const hour = Number(values.hour);
  const minute = Number(values.minute);

  return {
    dateKey: `${values.year}-${values.month}-${values.day}`,
    day: values.weekday as DayOfWeek,
    minutes: hour * 60 + minute,
  };
}

export function getSpecialHourForDate(
  location: HoursSource,
  dateKey: string,
): SpecialHour | undefined {
  return location.hours.specialHours.find((entry) => entry.date === dateKey);
}

export function getEffectivePeriodsForDate(
  location: HoursSource,
  dateKey: string,
): { periods: OpeningPeriod[]; special?: SpecialHour; closed: boolean } {
  const special = getSpecialHourForDate(location, dateKey);
  if (special) {
    return {
      periods: special.periods,
      special,
      closed: special.closed || special.periods.length === 0,
    };
  }

  const day = dayOfWeekFromDateKey(dateKey);
  const weekly = location.hours.days.find((entry) => entry.day === day);
  if (!weekly || weekly.closed) {
    return { periods: [], closed: true };
  }
  return { periods: weekly.periods, closed: false };
}

export function isTemporaryClosureActive(location: HoursSource, dateKey: string): boolean {
  const closure = location.hours.temporaryClosure;
  if (!closure) return false;
  return dateKey >= closure.start && dateKey <= closure.end;
}

function findNextOpening(
  location: HoursSource,
  todayKey: string,
  todayMinutes: number,
): { dateKey: string; dayOffset: number; time: string } | null {
  for (let offset = 0; offset <= 7; offset += 1) {
    const dateKey = addDaysToDateKey(todayKey, offset);
    if (isTemporaryClosureActive(location, dateKey)) continue;
    const effective = getEffectivePeriodsForDate(location, dateKey);
    if (effective.closed) continue;

    const periods = [...effective.periods].sort(
      (a, b) => minutesFromTime(a.opens) - minutesFromTime(b.opens),
    );

    for (const period of periods) {
      const opens = minutesFromTime(period.opens);
      if (offset === 0 && opens <= todayMinutes) continue;
      return { dateKey, dayOffset: offset, time: period.opens };
    }
  }
  return null;
}

function relativeDayLabel(dayOffset: number, dateKey: string): string {
  if (dayOffset === 0) return "today";
  if (dayOffset === 1) return "tomorrow";
  return dayOfWeekFromDateKey(dateKey);
}

export function getOpenStatus(location: HoursSource, now: Date = new Date()): OpenStatus {
  const zoned = getZonedNow(location.hours.timezone, now);
  const today = getEffectivePeriodsForDate(location, zoned.dateKey);
  const todayHours = today.closed
    ? today.special
      ? "Closed today"
      : "Closed today"
    : formatPeriods(today.periods);

  if (isTemporaryClosureActive(location, zoned.dateKey)) {
    return {
      state: "temporary",
      label: "Temporarily closed",
      detail: location.hours.temporaryClosure?.reason ?? "Please check back shortly.",
      tone: "notice",
      todayHours,
      specialNote: today.special?.note,
    };
  }

  if (!today.closed) {
    for (const period of today.periods) {
      const opens = minutesFromTime(period.opens);
      const closes = minutesFromTime(period.closes);
      const closesAdjusted = closes <= opens ? closes + 24 * 60 : closes;
      if (zoned.minutes >= opens && zoned.minutes < closesAdjusted) {
        return {
          state: "open",
          label: "Open now",
          detail: `Closes at ${formatTime(period.closes)}`,
          tone: "open",
          todayHours,
          specialNote: today.special?.note,
        };
      }
    }
  }

  // An overnight period from the previous day can still be open after midnight.
  const yesterdayKey = addDaysToDateKey(zoned.dateKey, -1);
  const yesterday = getEffectivePeriodsForDate(location, yesterdayKey);
  if (!yesterday.closed) {
    for (const period of yesterday.periods) {
      const opens = minutesFromTime(period.opens);
      const closes = minutesFromTime(period.closes);
      if (closes <= opens) {
        const closesAdjusted = closes + 24 * 60;
        const nowAdjusted = zoned.minutes + 24 * 60;
        if (nowAdjusted >= opens && nowAdjusted < closesAdjusted) {
          return {
            state: "open",
            label: "Open now",
            detail: `Closes at ${formatTime(period.closes)}`,
            tone: "open",
            todayHours,
            specialNote: today.special?.note,
          };
        }
      }
    }
  }

  const next = findNextOpening(location, zoned.dateKey, zoned.minutes);
  const detail = next
    ? `Opens ${relativeDayLabel(next.dayOffset, next.dateKey)} at ${formatTime(next.time)}`
    : "Please call for today's hours";

  return {
    state: "closed",
    label: "Closed now",
    detail,
    tone: today.special ? "notice" : "closed",
    todayHours,
    specialNote: today.special?.note,
  };
}

export function getUpcomingSpecialHours(
  location: HoursSource,
  now: Date = new Date(),
  limit = 4,
): SpecialHour[] {
  const todayKey = getZonedNow(location.hours.timezone, now).dateKey;
  return [...location.hours.specialHours]
    .filter((entry) => entry.date >= todayKey)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, limit);
}

export function formatSpecialDate(dateKey: string): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(new Date(Date.UTC(year, month - 1, day, 12)));
}

export function getStructuredOpeningHours(location: HoursSource) {
  const specifications: Array<{
    "@type": "OpeningHoursSpecification";
    dayOfWeek: string;
    opens: string;
    closes: string;
  }> = [];

  for (const day of location.hours.days) {
    if (day.closed) continue;
    for (const period of day.periods) {
      specifications.push({
        "@type": "OpeningHoursSpecification",
        dayOfWeek: `https://schema.org/${day.day}`,
        opens: period.opens,
        closes: period.closes,
      });
    }
  }

  return specifications;
}

export function getTodayHoursSummary(
  location: HoursSource,
  now: Date = new Date(),
): string {
  const zoned = getZonedNow(location.hours.timezone, now);
  const today = getEffectivePeriodsForDate(location, zoned.dateKey);
  if (today.closed) return "Closed today";
  return `${formatPeriods(today.periods)}`;
}
