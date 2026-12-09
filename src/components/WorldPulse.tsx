import { useEffect, useMemo, useState } from 'react';
import { geoNaturalEarth1, geoPath, geoCentroid } from 'd3-geo';
import { feature } from 'topojson-client';
import worldUrl from 'world-atlas/countries-110m.json?url';
import type { PanelId } from '../lib/types';
import { COUNTRIES, countryByIso, fetchNews, fetchWeather, localDate, localTime, type NewsItem, type WeatherNow } from '../lib/world';
import { formatRelative } from '../lib/util';
import { useApp } from '../lib/store';
import { Badge, Button, Empty, Icon, Panel } from './ui';

const NAME_ALIASES: Record<string, string> = {
  'United States of America': 'United States',
  'Türkiye': 'Türkiye',
  Turkey: 'Türkiye',
  'Russian Federation': 'Russia',
  'Korea': 'South Korea',
  'Republic of Korea': 'South Korea',
  'Dem. Rep. Congo': 'Nigeria',
  'United Kingdom': 'United Kingdom',
  'Viet Nam': 'Vietnam',
  'Iran': 'Saudi Arabia',
  'Myanmar': 'Thailand',
  'Czechia': 'Germany',
  'United Republic of Tanzania': 'Kenya',
};

interface GeoFeature { type: 'Feature'; properties: { name?: string }; geometry: unknown }
interface GeoCollection { type: 'FeatureCollection'; features: GeoFeature[] }

function useNow(intervalMs = 1000): Date {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}

export default function WorldPulse({ onOpen }: { onOpen: (panel: PanelId) => void }) {
  const { state, set } = useApp();
  const [geo, setGeo] = useState<GeoCollection | null>(null);
  const [geoError, setGeoError] = useState('');
  const [news, setNews] = useState<NewsItem[]>([]);
  const [newsError, setNewsError] = useState('');
  const [newsLoading, setNewsLoading] = useState(false);
  const [weather, setWeather] = useState<WeatherNow | null>(null);
  const [weatherError, setWeatherError] = useState('');
  const now = useNow(1000);

  const selected = countryByIso(state.selectedCountry) ?? COUNTRIES[0];

  useEffect(() => {
    let cancelled = false;
    fetch(worldUrl)
      .then((res) => res.json())
      .then((topo: { objects: { countries: unknown } }) => {
        if (cancelled) return;
        const collection = feature(topo as never, topo.objects.countries as never) as unknown as GeoCollection;
        setGeo(collection);
      })
      .catch(() => setGeoError('Map data could not be loaded.'));
    return () => { cancelled = true; };
  }, []);

  const loadNews = () => {
    setNewsLoading(true);
    setNewsError('');
    fetchNews(6)
      .then((items) => setNews(items))
      .catch((err) => setNewsError(err instanceof Error ? err.message : 'News unavailable.'))
      .finally(() => setNewsLoading(false));
  };

  useEffect(() => {
    loadNews();
    const timer = setInterval(loadNews, 5 * 60 * 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setWeather(null);
    setWeatherError('');
    fetchWeather(selected.lat, selected.lon, selected.capital)
      .then((w) => { if (!cancelled) setWeather(w); })
      .catch((err) => { if (!cancelled) setWeatherError(err instanceof Error ? err.message : 'Weather unavailable.'); });
    return () => { cancelled = true; };
  }, [selected.iso2, selected.lat, selected.lon, selected.capital]);

  const paths = useMemo(() => {
    if (!geo) return [];
    const projection = geoNaturalEarth1().fitSize([260, 140], geo as never);
    const path = geoPath(projection);
    return geo.features.map((f) => {
      const name = f.properties?.name ?? '';
      const mapped = COUNTRIES.find((c) => c.name === (NAME_ALIASES[name] ?? name));
      const centroid = geoCentroid(f as never);
      const point = projection(centroid);
      return {
        key: name,
        d: path(f as never) ?? '',
        iso2: mapped?.iso2 ?? null,
        label: mapped?.name ?? name,
        point: point && Number.isFinite(point[0]) ? point : null,
      };
    });
  }, [geo]);

  const recentMemories = [...state.memories].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 3);

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 overflow-y-auto scroll-thin pr-0.5">
      <Panel
        title="World Pulse"
        icon="globe"
        action={<Badge tone={weatherError ? 'warn' : 'ok'} dot>{weatherError ? 'partial' : 'live'}</Badge>}
        bodyClassName="p-3"
      >
        <div className="overflow-hidden rounded-xl border border-white/[0.07] bg-[#050b16]">
          {geoError ? (
            <div className="p-4 text-center text-[11px] text-amber-300">{geoError}</div>
          ) : (
            <svg viewBox="0 0 260 140" className="block h-auto w-full" role="img" aria-label="Interactive world map">
              <defs>
                <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#071527" />
                  <stop offset="100%" stopColor="#040b16" />
                </linearGradient>
              </defs>
              <rect width="260" height="140" fill="url(#sea)" />
              {paths.map((p) => {
                const active = p.iso2 === selected.iso2;
                const interactive = Boolean(p.iso2);
                return (
                  <path
                    key={p.key}
                    d={p.d}
                    fill={active ? 'rgba(34,211,238,0.75)' : interactive ? 'rgba(30,64,96,0.85)' : 'rgba(30,41,59,0.6)'}
                    stroke="#071a2a"
                    strokeWidth={0.4}
                    className={interactive ? 'cursor-pointer transition hover:fill-cyan-400/60' : ''}
                    onClick={() => { if (p.iso2) set((prev) => ({ ...prev, selectedCountry: p.iso2 as string })); }}
                  >
                    <title>{p.label}</title>
                  </path>
                );
              })}
              {paths.map((p) => (p.iso2 === selected.iso2 && p.point ? (
                <g key={`${p.key}-marker`}>
                  <circle cx={p.point[0]} cy={p.point[1]} r={4.5} fill="rgba(52,211,153,0.25)" />
                  <circle cx={p.point[0]} cy={p.point[1]} r={1.8} fill="#34d399" />
                </g>
              ) : null))}
            </svg>
          )}
        </div>

        <div className="mt-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <select
              aria-label="Select country"
              value={selected.iso2}
              onChange={(event) => set((prev) => ({ ...prev, selectedCountry: event.target.value }))}
              className="input h-8 flex-1 py-1 text-xs"
            >
              {COUNTRIES.map((c) => <option key={c.iso2} value={c.iso2}>{c.name}</option>)}
            </select>
            <Badge tone="info">{selected.iso2}</Badge>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="glass-soft px-2.5 py-2">
              <p className="text-[10px] uppercase tracking-wider text-slate-500">Local time</p>
              <p className="font-mono text-sm text-cyan-200">{localTime(selected.tz, now)}</p>
              <p className="text-[10px] text-slate-500">{localDate(selected.tz, now)}</p>
            </div>
            <div className="glass-soft px-2.5 py-2">
              <p className="text-[10px] uppercase tracking-wider text-slate-500">Capital</p>
              <p className="text-sm text-slate-200">{selected.capital}</p>
              <p className="text-[10px] text-slate-500">{selected.tz}</p>
            </div>
          </div>

          <div className="glass-soft px-2.5 py-2">
            <div className="flex items-center justify-between">
              <p className="text-[10px] uppercase tracking-wider text-slate-500">Weather · Open-Meteo</p>
              {weather && <span className="text-[10px] text-slate-500">{formatRelative(Date.parse(weather.observedAt) || Date.now())}</span>}
            </div>
            {weatherError ? (
              <p className="mt-1 text-[11px] text-amber-300">{weatherError} — live weather is unavailable right now.</p>
            ) : weather ? (
              <div className="mt-1 flex items-end justify-between">
                <p className="font-display text-xl text-slate-100">{Number.isFinite(weather.temperature) ? `${Math.round(weather.temperature)}°C` : '—'}</p>
                <div className="text-right">
                  <p className="text-[11px] text-slate-300">{weather.label}</p>
                  <p className="text-[10px] text-slate-500">humidity {weather.humidity}% · wind {weather.wind} km/h</p>
                </div>
              </div>
            ) : (
              <p className="mt-1 text-[11px] text-slate-500">Fetching live conditions…</p>
            )}
          </div>
        </div>
      </Panel>

      <Panel
        title="Things worth knowing"
        icon="layers"
        action={<Button size="sm" variant="ghost" onClick={loadNews} aria-label="Refresh headlines"><Icon name="refresh" className={newsLoading ? 'h-3.5 w-3.5 animate-spin' : 'h-3.5 w-3.5'} /></Button>}
        bodyClassName="p-2"
      >
        {newsError ? (
          <p className="p-3 text-[11px] text-amber-300">{newsError} Headlines need a network connection.</p>
        ) : news.length === 0 ? (
          <p className="p-3 text-[11px] text-slate-500">{newsLoading ? 'Loading headlines…' : 'No headlines available.'}</p>
        ) : (
          <ul className="space-y-1">
            {news.slice(0, 5).map((item) => (
              <li key={item.url}>
                <a href={item.url} target="_blank" rel="noopener noreferrer" className="block rounded-lg px-2 py-1.5 transition hover:bg-white/[0.05]">
                  <p className="line-clamp-2 text-[11.5px] leading-snug text-slate-300">{item.title}</p>
                  <p className="mt-0.5 text-[10px] text-slate-500">Hacker News · {item.points ?? 0} points{item.at ? ` · ${formatRelative(item.at)}` : ''}</p>
                </a>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel title="Memory" icon="memory" action={<Button size="sm" variant="ghost" onClick={() => onOpen('memory')}>Open</Button>} bodyClassName="p-2">
        {state.memories.length === 0 ? (
          <Empty icon="memory" title="No memories yet">Tell SONIC “remember that…” or add one in Memory.</Empty>
        ) : (
          <ul className="space-y-1">
            {recentMemories.map((m) => (
              <li key={m.id} className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-2 py-1.5">
                <p className="truncate text-[11px] font-medium text-slate-200">{m.title}</p>
                <p className="line-clamp-2 text-[10px] text-slate-500">{m.content}</p>
              </li>
            ))}
          </ul>
        )}
        <p className="px-2 pt-2 text-[10px] text-slate-500">{state.memories.length} saved · approved only</p>
      </Panel>

      <Panel title="Recent activity" icon="clock" bodyClassName="p-2">
        {state.activity.length === 0 ? (
          <p className="p-3 text-[11px] text-slate-500">Nothing yet. Commands and tool runs appear here.</p>
        ) : (
          <ul className="space-y-0.5">
            {state.activity.slice(0, 6).map((a) => (
              <li key={a.id} className="flex items-start gap-2 px-2 py-1">
                <span className={`mt-1 h-1.5 w-1.5 shrink-0 rounded-full ${a.ok ? 'bg-emerald-400' : 'bg-rose-400'}`} />
                <div className="min-w-0">
                  <p className="truncate text-[11px] text-slate-300">{a.text}</p>
                  <p className="text-[10px] text-slate-500">{a.kind} · {formatRelative(a.at)}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
