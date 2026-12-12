import { Temporal } from '@js-temporal/polyfill';
import lookup from '@photostructure/tz-lookup';

export function propertyZone(latitude: number, longitude: number) {
  if (!(Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180)) return null;
  return lookup(latitude, longitude);
}

export function initialSeason(zone: string | null) {
  const today = Temporal.Now.plainDateISO(zone ?? 'UTC');
  return { year: today.year, stop: Math.min(25, Math.round((today.dayOfYear - 1) / 14)) };
}

export function seasonDate(year: number, stop: number) {
  return Temporal.PlainDate.from({ year, month: 1, day: 1 }).add({ days: stop * 14 });
}
