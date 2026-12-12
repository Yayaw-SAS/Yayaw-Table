/**
 * Time zones: the list people search, a zone's offset on a day, and wall
 * clock times read in a zone with their daylight-saving edge cases. A local
 * time that does not exist (clocks go forward) moves to the first time that
 * does; a local time that happens twice (clocks go back) offers both
 * instants, the earlier one by default.
 */

const FALLBACK_ZONES = [
  "UTC",
  "Africa/Abidjan",
  "Africa/Cairo",
  "Africa/Casablanca",
  "Africa/Johannesburg",
  "Africa/Lagos",
  "America/Anchorage",
  "America/Bogota",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/Mexico_City",
  "America/New_York",
  "America/Sao_Paulo",
  "America/Toronto",
  "Asia/Bangkok",
  "Asia/Dubai",
  "Asia/Hong_Kong",
  "Asia/Kolkata",
  "Asia/Shanghai",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Atlantic/Reykjavik",
  "Australia/Sydney",
  "Europe/Berlin",
  "Europe/Brussels",
  "Europe/Lisbon",
  "Europe/London",
  "Europe/Madrid",
  "Europe/Paris",
  "Europe/Rome",
  "Europe/Zurich",
  "Indian/Reunion",
  "Pacific/Auckland",
  "Pacific/Noumea",
  "Pacific/Tahiti",
];

let zoneCache: string[] | undefined;

/** Every IANA zone the runtime knows (a short list on older runtimes). */
export function timeZoneIds(): string[] {
  if (zoneCache) {
    return zoneCache;
  }
  const intl = Intl as typeof Intl & {
    supportedValuesOf?: (key: string) => string[];
  };
  const listed = intl.supportedValuesOf?.("timeZone") ?? [];
  zoneCache = listed.length
    ? ["UTC", ...listed.filter((zone) => zone !== "UTC")]
    : FALLBACK_ZONES;
  return zoneCache;
}

/** Whether the runtime knows a zone. */
export function isTimeZone(zone: unknown): zone is string {
  if (typeof zone !== "string" || !zone) {
    return false;
  }
  try {
    new Intl.DateTimeFormat("en", { timeZone: zone }).format(0);
    return true;
  } catch {
    return false;
  }
}

const PARTS_CACHE = new Map<string, Intl.DateTimeFormat>();

function partsFormat(zone: string): Intl.DateTimeFormat {
  let format = PARTS_CACHE.get(zone);
  if (!format) {
    format = new Intl.DateTimeFormat("en-US", {
      timeZone: zone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    PARTS_CACHE.set(zone, format);
  }
  return format;
}

/** The zone's offset from UTC at an instant, in minutes (Paris in winter: 60). */
export function zoneOffsetMinutes(time: number, zone: string): number {
  const parts: Record<string, number> = {};
  for (const part of partsFormat(zone).formatToParts(new Date(time))) {
    if (part.type !== "literal") {
      parts[part.type] = Number(part.value);
    }
  }
  const asUtc = Date.UTC(
    parts.year ?? 1970,
    (parts.month ?? 1) - 1,
    parts.day ?? 1,
    parts.hour ?? 0,
    parts.minute ?? 0,
    parts.second ?? 0
  );
  return Math.round((asUtc - Math.floor(time / 1000) * 1000) / 60_000);
}

/** An offset as people read it: `UTC+01:00`, `UTC−05:30`, `UTC`. */
export function formatOffset(minutes: number): string {
  if (minutes === 0) {
    return "UTC";
  }
  const sign = minutes > 0 ? "+" : "−";
  const total = Math.abs(minutes);
  const hours = String(Math.floor(total / 60)).padStart(2, "0");
  const rest = String(total % 60).padStart(2, "0");
  return `UTC${sign}${hours}:${rest}`;
}

/** A zone as a list shows it: `Europe/Paris (UTC+01:00)` at an instant. */
export function timeZoneLabel(zone: string, at: number = Date.now()): string {
  if (!isTimeZone(zone)) {
    return zone;
  }
  return `${zone.replaceAll("_", " ")} (${formatOffset(zoneOffsetMinutes(at, zone))})`;
}

/** Zones whose name or offset contains the query (accents and case ignored). */
export function searchTimeZones(
  query: string,
  at: number = Date.now(),
  limit = 50
): string[] {
  const needle = fold(query.trim());
  const zones = timeZoneIds();
  if (!needle) {
    return zones.slice(0, limit);
  }
  const matches: string[] = [];
  for (const zone of zones) {
    if (fold(timeZoneLabel(zone, at)).includes(needle)) {
      matches.push(zone);
      if (matches.length >= limit) {
        break;
      }
    }
  }
  return matches;
}

const DIACRITICS = /[̀-ͯ]/g;
const fold = (text: string) =>
  text.normalize("NFD").replace(DIACRITICS, "").toLowerCase();

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const CLOCK = /^(\d{1,2}):(\d{2})$/;

/** A wall clock time in a zone, with its daylight-saving status. */
export interface ZonedTimeResolution {
  /** `ok`: one instant; `gap`: the time does not exist; `overlap`: it happens twice. */
  status: "gap" | "ok" | "overlap";
  /** The instant used (ISO): the shifted one in a gap, the chosen one in an overlap. */
  instant: string;
  /** Both instants of an overlap, earlier first. */
  candidates: string[];
  /** Offsets of the candidates, in minutes. */
  offsets: number[];
  /** The local time actually used, `HH:mm` (differs from the input in a gap). */
  time: string;
}

const pad = (value: number) => String(value).padStart(2, "0");

/**
 * A day (`YYYY-MM-DD`) and a time (`HH:mm`) in a zone as instants. `choice`
 * picks the second instant of an overlap; a gap moves forward by its length.
 */
export function resolveZonedTime(
  day: string,
  time: string,
  zone: string,
  choice: "earlier" | "later" = "earlier"
): ZonedTimeResolution | undefined {
  const date = DAY.exec(day);
  const clock = CLOCK.exec(time);
  if (!(date && clock && isTimeZone(zone))) {
    return;
  }
  const hours = Number(clock[1]);
  const minutes = Number(clock[2]);
  if (hours > 23 || minutes > 59) {
    return;
  }
  const wall = Date.UTC(
    Number(date[1]),
    Number(date[2]) - 1,
    Number(date[3]),
    hours,
    minutes
  );
  // The offsets in force a day around the time cover every transition.
  const offsets = [
    ...new Set([
      zoneOffsetMinutes(wall - 86_400_000, zone),
      zoneOffsetMinutes(wall, zone),
      zoneOffsetMinutes(wall + 86_400_000, zone),
    ]),
  ];
  const matches = offsets
    .map((offset) => wall - offset * 60_000)
    .filter(
      (instant) => zoneOffsetMinutes(instant, zone) * 60_000 === wall - instant
    )
    .sort((left, right) => left - right);
  if (matches.length === 0) {
    // A gap: the clock jumps over this time; keep the same elapsed time.
    const before = zoneOffsetMinutes(wall - 86_400_000, zone);
    const instant = wall - before * 60_000;
    const after = zoneOffsetMinutes(instant, zone);
    const shifted = new Date(instant + after * 60_000);
    return {
      status: "gap",
      instant: new Date(instant).toISOString(),
      candidates: [new Date(instant).toISOString()],
      offsets: [after],
      time: `${pad(shifted.getUTCHours())}:${pad(shifted.getUTCMinutes())}`,
    };
  }
  const unique = [...new Set(matches)];
  const chosen =
    unique.length > 1 && choice === "later" ? unique[1] : unique[0];
  return {
    status: unique.length > 1 ? "overlap" : "ok",
    instant: new Date(chosen ?? wall).toISOString(),
    candidates: unique.map((instant) => new Date(instant).toISOString()),
    offsets: unique.map((instant) => zoneOffsetMinutes(instant, zone)),
    time: `${pad(hours)}:${pad(minutes)}`,
  };
}

/** The local day and time of an instant in a zone. */
export function zonedParts(
  instant: unknown,
  zone: string
): { day: string; time: string; offset: number } | undefined {
  const time =
    typeof instant === "string" || typeof instant === "number"
      ? new Date(instant).getTime()
      : Number.NaN;
  if (!(Number.isFinite(time) && isTimeZone(zone))) {
    return;
  }
  const offset = zoneOffsetMinutes(time, zone);
  const wall = new Date(time + offset * 60_000);
  return {
    day: `${wall.getUTCFullYear()}-${pad(wall.getUTCMonth() + 1)}-${pad(wall.getUTCDate())}`,
    time: `${pad(wall.getUTCHours())}:${pad(wall.getUTCMinutes())}`,
    offset,
  };
}
