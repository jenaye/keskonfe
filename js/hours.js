// Hours utilities. Input is untrusted user-contributed JSON, so every parse is defensive.

export const DAY_KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

export const DAY_LABELS_FR = {
  mon: 'Lundi',
  tue: 'Mardi',
  wed: 'Mercredi',
  thu: 'Jeudi',
  fri: 'Vendredi',
  sat: 'Samedi',
  sun: 'Dimanche',
};

export const DAY_SHORT_FR = {
  mon: 'Lun', tue: 'Mar', wed: 'Mer', thu: 'Jeu', fri: 'Ven', sat: 'Sam', sun: 'Dim',
};

/** JS Date#getDay() returns 0=Sunday..6=Saturday. Map to our keys. */
export function dayKeyFromDate(date) {
  return ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][date.getDay()];
}

/** Parse "HH:MM-HH:MM" into [startMin, endMin], or null if invalid. */
function parseRange(str) {
  if (typeof str !== 'string') return null;
  const m = /^(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})$/.exec(str.trim());
  if (!m) return null;
  const h1 = +m[1], m1 = +m[2], h2 = +m[3], m2 = +m[4];
  if (h1 > 23 || h2 > 24 || m1 > 59 || m2 > 59) return null;
  const start = h1 * 60 + m1;
  const end = h2 * 60 + m2;
  if (end <= start) return null; // overnight ranges not supported; use 23:59 as EOD
  return [start, end];
}

/** Parse "HH:MM" into minutes from midnight, or null if invalid. */
function parseTime(str) {
  if (typeof str !== 'string') return null;
  const m = /^(\d{1,2}):(\d{2})$/.exec(str.trim());
  if (!m) return null;
  const h = +m[1], mn = +m[2];
  if (h > 23 || mn > 59) return null;
  return h * 60 + mn;
}

/** Returns [[start,end],...] for a given day key, filtered to valid ranges only. */
export function rangesForDay(place, dayKey) {
  if (!place || !place.hours) return [];
  const raw = place.hours[dayKey];
  if (!Array.isArray(raw)) return [];
  return raw.map(parseRange).filter(Boolean);
}

/** Returns [minutes,...] for a given day key's booking slots. */
export function bookingSlotsForDay(place, dayKey) {
  if (!place || !place.bookingSlots) return [];
  const raw = place.bookingSlots[dayKey];
  if (!Array.isArray(raw)) return [];
  return raw.map(parseTime).filter((v) => v !== null);
}

/** True if the place operates solely by booking slots (no continuous hours). */
export function isByAppointment(place) {
  if (!place) return false;
  const hasSlots = !!place.bookingSlots && DAY_KEYS.some((k) => bookingSlotsForDay(place, k).length > 0);
  const hasHours = DAY_KEYS.some((k) => rangesForDay(place, k).length > 0);
  return hasSlots && !hasHours;
}

/** True if a day is "on reservation only" (declared via reservationDays). */
export function isReservationDay(place, dayKey) {
  if (!place || !Array.isArray(place.reservationDays)) return false;
  return place.reservationDays.includes(dayKey);
}

/** Format one day's ranges as "09:15–18:45" or "10:00–12:00, 14:15–18:45". */
export function formatDay(place, dayKey) {
  const ranges = rangesForDay(place, dayKey);
  if (ranges.length > 0) {
    return ranges.map(([s, e]) => `${pad(s)}–${pad(e)}`).join(', ');
  }
  const slots = bookingSlotsForDay(place, dayKey);
  if (slots.length > 0) {
    return slots.map(pad).join(' · ');
  }
  if (isReservationDay(place, dayKey)) return 'Sur réservation';
  return 'Fermé';
}

function pad(min) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** Date-string YYYY-MM-DD in local time. */
function toLocalISODate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Open status at a given date.
 * Returns one of: 'open' | 'closed' | 'appointment' | 'slots'
 * - 'open': currently in a continuous opening range
 * - 'appointment': today is a "sur réservation" day (reservationDays)
 * - 'slots': today has booking slots available
 * - 'closed': otherwise
 */
export function openStatusAt(place, date) {
  if (!place) return 'closed';
  if (Array.isArray(place.closedDates) && place.closedDates.includes(toLocalISODate(date))) {
    return 'closed';
  }
  const key = dayKeyFromDate(date);
  const ranges = rangesForDay(place, key);
  if (ranges.length > 0) {
    const nowMin = date.getHours() * 60 + date.getMinutes();
    if (ranges.some(([s, e]) => nowMin >= s && nowMin < e)) return 'open';
    return 'closed';
  }
  if (bookingSlotsForDay(place, key).length > 0) return 'slots';
  if (isReservationDay(place, key)) return 'appointment';
  return 'closed';
}

/** Legacy helper for "open NOW" filter: true only if continuously open. */
export function isOpenAt(place, date) {
  return openStatusAt(place, date) === 'open';
}

/** Set of day keys where the place is accessible (hours OR slots OR reservation). */
export function openDaysSet(place) {
  const out = new Set();
  for (const k of DAY_KEYS) {
    if (
      rangesForDay(place, k).length > 0 ||
      bookingSlotsForDay(place, k).length > 0 ||
      isReservationDay(place, k)
    ) {
      out.add(k);
    }
  }
  return out;
}

/** True if the place is accessible on at least one of the given day keys. */
export function matchesDays(place, selectedDays) {
  if (!selectedDays || selectedDays.size === 0) return true;
  const open = openDaysSet(place);
  for (const d of selectedDays) {
    if (open.has(d)) return true;
  }
  return false;
}
