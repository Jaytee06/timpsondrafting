import { useMemo, useState, type PointerEvent } from 'react';
import { Leaf, Snowflake, Sprout, Sun } from 'lucide-react';
import { initialSeason, propertyZone, seasonDate } from '../viewer/propertyTime';
import { solarPosition } from '../viewer/solarPosition';

export type SunPreview = ReturnType<typeof solarPosition> & { date: Date; modelNorth: number };
type Location = { latitude: number; longitude: number };

export function useSunPreview(site?: Location) {
  const [enabled, setEnabled] = useState(false);
  const [latitude, setLatitude] = useState('37.10');
  const [longitude, setLongitude] = useState('-113.58');
  const [north, setNorth] = useState('0');
  const lat = site?.latitude ?? Number(latitude);
  const lng = site?.longitude ?? Number(longitude);
  const zone = useMemo(() => propertyZone(lat, lng), [lat, lng]);
  const [season, setSeason] = useState(() => initialSeason(zone));
  const [position, setPosition] = useState(0.5);
  const day = useMemo(() => seasonDate(season.year, season.stop), [season]);
  const daylight = useMemo(() => {
    if (!zone) return [];
    const start = day.toZonedDateTime(zone);
    const end = start.add({ days: 1 }).epochMilliseconds;
    const samples: Date[] = [];
    // Step through real instants so daylight saving transitions stay on the local date.
    for (let ms = start.epochMilliseconds; ms < end; ms += 5 * 60_000) {
      const date = new Date(ms);
      if (solarPosition(date, lat, lng).elevation > 0) samples.push(date);
    }
    return samples;
  }, [day, zone, lat, lng]);
  const last = Math.max(0, daylight.length - 1);
  const index = Math.round(position * last);
  const date = daylight[index];
  const valid = site || (latitude && longitude && north && Math.abs(Number(north)) <= 360);
  const preview = enabled && valid && date ? { date, modelNorth: Number(north), ...solarPosition(date, lat, lng) } : null;
  const label = date && zone ? date.toLocaleTimeString('en-US', {
    timeZone: zone, hour: 'numeric', minute: '2-digit', timeZoneName: 'short',
  }) : 'No daylight';
  return { enabled, setEnabled, season, setSeason, day, index, last, setPosition, latitude, setLatitude, longitude, setLongitude, north, setNorth, preview, site, label, hasDaylight: Boolean(date) };
}

function TimeDial({ settings }: { settings: ReturnType<typeof useSunPreview> }) {
  const { index, last, enabled, setEnabled, setPosition, label } = settings;
  const update = (value: number) => {
    if (!last) return;
    setPosition(Math.max(0, Math.min(1, value / last)));
    setEnabled(true);
  };
  const point = (event: PointerEvent<HTMLDivElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - bounds.left - bounds.width / 2;
    const y = Math.max(0, bounds.bottom - 10 - event.clientY);
    if (Math.hypot(x, y) < bounds.width / 6) return;
    update(Math.round(last * (0.5 + Math.atan2(x, y) / Math.PI)));
  };

  return <div className="relative mx-auto min-w-0 max-w-48 flex-1">
    <div className="aspect-[2/1]" />
    <div className="h-2.5" />
    <div role="slider" tabIndex={0} aria-label="Local time of day" aria-valuetext={label}
      aria-valuemin={0} aria-valuemax={last} aria-valuenow={index} aria-disabled={!last} title={label}
      className="absolute inset-0 cursor-pointer touch-none rounded-lg focus-visible:outline focus-visible:outline-sky-200"
      onPointerDown={event => {
        if (!event.isPrimary || event.button !== 0) return;
        event.currentTarget.focus({ preventScroll: true });
        event.currentTarget.setPointerCapture(event.pointerId);
        point(event);
      }}
      onPointerMove={event => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) point(event);
      }}
      onKeyDown={event => {
        const keys: Record<string, number> = {
          ArrowUp: index + 1, ArrowRight: index + 1,
          ArrowDown: index - 1, ArrowLeft: index - 1,
          PageUp: index + 12, PageDown: index - 12, Home: 0, End: last,
        };
        if (!(event.key in keys)) return;
        event.preventDefault();
        event.stopPropagation();
        update(keys[event.key]);
      }}>
      <div className="pointer-events-none absolute inset-x-2.5 bottom-2.5 aspect-[2/1] rounded-t-[100%_200%]" style={{
        background: 'linear-gradient(90deg, #efb59a, #fff1b8 50%, #f1a88a)',
        maskImage: 'radial-gradient(ellipse 50% 100% at bottom, transparent calc(100% - 8px), black calc(100% - 7px))',
      }} />
      <div className="pointer-events-none absolute inset-x-2.5 bottom-2.5 aspect-[2/1] origin-bottom"
        style={{ transform: `rotate(${last ? index / last * 180 - 90 : 0}deg)` }}>
        <span className="absolute left-1/2 top-1 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-slate-800 bg-white shadow" />
      </div>
    </div>
    <button type="button" aria-label="Preview sunlight" aria-pressed={enabled}
      title={enabled ? 'Turn off sunlight preview' : 'Preview sunlight'} onClick={() => setEnabled(!enabled)}
      className={`absolute bottom-0 left-1/2 grid size-10 -translate-x-1/2 place-items-center rounded-full hover:bg-white/5 ${enabled ? 'text-amber-200' : 'text-slate-400'}`}>
      <Sun size={21} strokeWidth={1.5} />
    </button>
  </div>;
}

export default function SunControls({ settings }: { settings: ReturnType<typeof useSunPreview> }) {
  const input = 'block w-full rounded border border-white/20 bg-slate-950 px-2 py-1 text-white';
  const date = settings.day.toLocaleString('en-US', { month: 'long', day: 'numeric' });
  return <fieldset aria-label="Sun position" className="grid min-w-0 gap-2 text-xs text-slate-200">
    <div className="flex items-center gap-2">
      <div className="flex shrink-0 items-center">
        <div aria-hidden="true" className="grid h-24 grid-rows-4 place-items-center opacity-80">
          <Snowflake size={15} strokeWidth={1.5} className="text-sky-200" />
          <Sprout size={15} strokeWidth={1.5} className="text-emerald-200" />
          <Sun size={15} strokeWidth={1.5} className="text-amber-200" />
          <Leaf size={15} strokeWidth={1.5} className="text-orange-200" />
        </div>
        <input type="range" aria-orientation="vertical" min={0} max={25} step={1} value={settings.season.stop}
          aria-label="Season" aria-valuetext={date} title={date}
          className="sun-season h-24 w-8 shrink-0 cursor-pointer appearance-none rounded-full"
          onChange={event => {
            settings.setSeason({ ...settings.season, stop: event.currentTarget.valueAsNumber });
            settings.setEnabled(true);
          }} />
      </div>
      <TimeDial settings={settings} />
    </div>
    {!settings.site && <details>
      <summary className="cursor-pointer text-slate-400">Location and north</summary>
      <div className="my-2 grid grid-cols-2 gap-2">
        <label>Latitude<input className={input} type="number" min="-90" max="90" step="any" value={settings.latitude} onChange={e => settings.setLatitude(e.target.value)} /></label>
        <label>Longitude<input className={input} type="number" min="-180" max="180" step="any" value={settings.longitude} onChange={e => settings.setLongitude(e.target.value)} /></label>
      </div>
      <label>True north (° clockwise from model −Z)<input className={input} type="number" min="-360" max="360" step="any" value={settings.north} onChange={e => settings.setNorth(e.target.value)} /></label>
    </details>}
    {settings.enabled && !settings.preview && <p role="alert">{settings.hasDaylight ? 'Check the location and north settings.' : 'No daylight at this location. Try another season.'}</p>}
  </fieldset>;
}
