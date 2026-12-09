import { useEffect, useState } from 'react';
import { CloudSun, MapPin, RefreshCw, Radio } from 'lucide-react';
import { Badge, Button, Panel, Stat } from '../components/ui/kit';
import { PageHeader } from '../components/AppShell';
import { formatClock, timeAgo } from '../lib/format';

interface Weather {
  temperature: number;
  apparent: number;
  humidity: number;
  wind: number;
  code: number;
  sunrise: string;
  sunset: string;
  min: number;
  max: number;
  place: string;
  fetchedAt: number;
}

const WEATHER_CODES: Record<number, string> = {
  0: 'Clear sky',
  1: 'Mainly clear',
  2: 'Partly cloudy',
  3: 'Overcast',
  45: 'Fog',
  48: 'Rime fog',
  51: 'Light drizzle',
  53: 'Drizzle',
  55: 'Heavy drizzle',
  61: 'Light rain',
  63: 'Rain',
  65: 'Heavy rain',
  71: 'Light snow',
  73: 'Snow',
  75: 'Heavy snow',
  80: 'Rain showers',
  81: 'Showers',
  82: 'Violent showers',
  95: 'Thunderstorm',
  96: 'Thunderstorm + hail',
  99: 'Severe thunderstorm',
};

const CITIES = [
  { label: 'Dhaka', lat: 23.8103, lon: 90.4125, timezone: 'Asia/Dhaka' },
  { label: 'London', lat: 51.5072, lon: -0.1276, timezone: 'Europe/London' },
  { label: 'New York', lat: 40.7128, lon: -74.006, timezone: 'America/New_York' },
  { label: 'Tokyo', lat: 35.6762, lon: 139.6503, timezone: 'Asia/Tokyo' },
];

export default function LivePage() {
  const [now, setNow] = useState(new Date());
  const [weather, setWeather] = useState<Weather | null>(null);
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [error, setError] = useState('');

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const loadWeather = async (lat: number, lon: number, place: string) => {
    setStatus('loading');
    setError('');
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,sunrise,sunset&timezone=auto`;
      const response = await fetch(url);
      if (!response.ok) throw new Error(`Weather service returned ${response.status}.`);
      const data = (await response.json()) as {
        current: { temperature_2m: number; relative_humidity_2m: number; apparent_temperature: number; weather_code: number; wind_speed_10m: number };
        daily: { temperature_2m_max: number[]; temperature_2m_min: number[]; sunrise: string[]; sunset: string[] };
      };
      setWeather({
        temperature: data.current.temperature_2m,
        apparent: data.current.apparent_temperature,
        humidity: data.current.relative_humidity_2m,
        wind: data.current.wind_speed_10m,
        code: data.current.weather_code,
        min: data.daily.temperature_2m_min[0],
        max: data.daily.temperature_2m_max[0],
        sunrise: new Date(data.daily.sunrise[0]).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }),
        sunset: new Date(data.daily.sunset[0]).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }),
        place,
        fetchedAt: Date.now(),
      });
      setStatus('ready');
    } catch (caught) {
      setStatus('error');
      setError(caught instanceof Error ? caught.message : 'Weather is unavailable right now.');
    }
  };

  const useLocation = () => {
    if (!navigator.geolocation) {
      setError('This browser has no geolocation.');
      return;
    }
    setStatus('loading');
    navigator.geolocation.getCurrentPosition(
      (position) => void loadWeather(position.coords.latitude, position.coords.longitude, 'Your location'),
      (geoError) => {
        setStatus('error');
        setError(`Location permission: ${geoError.message}`);
      },
      { timeout: 8000 },
    );
  };

  useEffect(() => {
    void loadWeather(23.8103, 90.4125, 'Dhaka');
  }, []);

  return (
    <div>
      <PageHeader
        title="Live Information"
        description="Clock and weather come from your device clock and the free Open-Meteo API. No key, no tracking, and the source is named on every card."
        icon={<Radio size={18} />}
        actions={<Badge tone="mint">open-meteo.com</Badge>}
      />

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)]">
        <Panel className="relative overflow-hidden p-5">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_0%,rgba(54,221,242,0.12),transparent_55%)]" />
          <div className="relative">
            <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-mute">Local time</p>
            <p className="mt-1 font-display text-4xl font-semibold tracking-tight text-ink sm:text-5xl">{formatClock(now)}</p>
            <p className="mt-1.5 text-sm text-mute">
              {now.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-mute">
              <Badge tone="aqua">{Intl.DateTimeFormat().resolvedOptions().timeZone}</Badge>
              <span className="font-mono">UTC {now.toISOString().slice(11, 19)}</span>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {CITIES.map((city) => (
                <div key={city.label} className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-2.5 py-2">
                  <p className="text-[10px] uppercase tracking-[0.14em] text-mute">{city.label}</p>
                  <p className="mt-0.5 font-mono text-sm text-ink">
                    {now.toLocaleTimeString(undefined, { timeZone: city.timezone, hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </Panel>

        <Panel className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CloudSun size={16} className="text-aqua" />
              <h2 className="font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-mute">Weather</h2>
            </div>
            <Badge tone={status === 'error' ? 'coral' : status === 'loading' ? 'plasma' : 'mute'}>{status === 'loading' ? 'loading' : status}</Badge>
          </div>

          {weather ? (
            <>
              <div className="flex items-end justify-between">
                <div>
                  <p className="font-display text-4xl font-semibold text-ink">{Math.round(weather.temperature)}°</p>
                  <p className="mt-0.5 text-xs text-mute">{WEATHER_CODES[weather.code] ?? `Code ${weather.code}`}</p>
                </div>
                <div className="text-right text-[11px] text-mute">
                  <p className="flex items-center justify-end gap-1">
                    <MapPin size={11} /> {weather.place}
                  </p>
                  <p className="mt-0.5">
                    feels {Math.round(weather.apparent)}° · H {Math.round(weather.max)}° L {Math.round(weather.min)}°
                  </p>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Stat label="Humidity" value={`${Math.round(weather.humidity)}%`} tone="aqua" />
                <Stat label="Wind" value={`${Math.round(weather.wind)} km/h`} tone="mint" />
                <Stat label="Sunrise" value={weather.sunrise} tone="plasma" />
                <Stat label="Sunset" value={weather.sunset} tone="plasma" />
              </div>
              <div className="mt-3 flex items-center justify-between">
                <span className="text-[10px] text-mute/70">fetched {timeAgo(weather.fetchedAt)}</span>
                <div className="flex gap-1.5">
                  <Button size="sm" variant="ghost" onClick={() => void loadWeather(23.8103, 90.4125, 'Dhaka')}>
                    <RefreshCw size={11} /> Refresh
                  </Button>
                  <Button size="sm" variant="soft" onClick={useLocation}>
                    <MapPin size={11} /> My location
                  </Button>
                </div>
              </div>
            </>
          ) : (
            <p className="py-10 text-center text-xs text-mute">{status === 'loading' ? 'Fetching open weather data…' : 'Weather is unavailable.'}</p>
          )}

          {error ? <p className="mt-2 rounded-lg border border-coral/20 bg-coral/[0.06] px-2.5 py-1.5 text-[11px] leading-relaxed text-coral">{error}</p> : null}
          <p className="mt-3 text-[10px] leading-relaxed text-mute/60">
            Weather data: Open-Meteo (free, keyless). Location is only requested when you tap “My location” and is never stored.
          </p>
        </Panel>
      </div>

      <Panel className="mt-3 p-4">
        <h2 className="mb-2 font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-mute">About this feed</h2>
        <p className="text-[11px] leading-relaxed text-mute">
          This page does not scrape news or social feeds. Live web search opens in a real browser tab (Skills → Web search) because a
          browser page cannot read another site's content without that site's permission. Weather and time are genuinely live.
        </p>
      </Panel>
    </div>
  );
}
