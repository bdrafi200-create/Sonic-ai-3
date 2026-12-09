export interface Country {
  iso2: string;
  name: string;
  capital: string;
  lat: number;
  lon: number;
  tz: string;
}

export const COUNTRIES: Country[] = [
  { iso2: 'BD', name: 'Bangladesh', capital: 'Dhaka', lat: 23.81, lon: 90.41, tz: 'Asia/Dhaka' },
  { iso2: 'IN', name: 'India', capital: 'New Delhi', lat: 28.61, lon: 77.21, tz: 'Asia/Kolkata' },
  { iso2: 'PK', name: 'Pakistan', capital: 'Islamabad', lat: 33.68, lon: 73.05, tz: 'Asia/Karachi' },
  { iso2: 'NP', name: 'Nepal', capital: 'Kathmandu', lat: 27.72, lon: 85.32, tz: 'Asia/Kathmandu' },
  { iso2: 'LK', name: 'Sri Lanka', capital: 'Colombo', lat: 6.93, lon: 79.86, tz: 'Asia/Colombo' },
  { iso2: 'CN', name: 'China', capital: 'Beijing', lat: 39.9, lon: 116.41, tz: 'Asia/Shanghai' },
  { iso2: 'JP', name: 'Japan', capital: 'Tokyo', lat: 35.68, lon: 139.69, tz: 'Asia/Tokyo' },
  { iso2: 'KR', name: 'South Korea', capital: 'Seoul', lat: 37.57, lon: 126.98, tz: 'Asia/Seoul' },
  { iso2: 'SG', name: 'Singapore', capital: 'Singapore', lat: 1.35, lon: 103.82, tz: 'Asia/Singapore' },
  { iso2: 'MY', name: 'Malaysia', capital: 'Kuala Lumpur', lat: 3.14, lon: 101.69, tz: 'Asia/Kuala_Lumpur' },
  { iso2: 'TH', name: 'Thailand', capital: 'Bangkok', lat: 13.76, lon: 100.5, tz: 'Asia/Bangkok' },
  { iso2: 'VN', name: 'Vietnam', capital: 'Hanoi', lat: 21.03, lon: 105.85, tz: 'Asia/Ho_Chi_Minh' },
  { iso2: 'ID', name: 'Indonesia', capital: 'Jakarta', lat: -6.21, lon: 106.85, tz: 'Asia/Jakarta' },
  { iso2: 'PH', name: 'Philippines', capital: 'Manila', lat: 14.6, lon: 120.98, tz: 'Asia/Manila' },
  { iso2: 'AE', name: 'United Arab Emirates', capital: 'Abu Dhabi', lat: 24.45, lon: 54.38, tz: 'Asia/Dubai' },
  { iso2: 'SA', name: 'Saudi Arabia', capital: 'Riyadh', lat: 24.71, lon: 46.68, tz: 'Asia/Riyadh' },
  { iso2: 'QA', name: 'Qatar', capital: 'Doha', lat: 25.29, lon: 51.53, tz: 'Asia/Qatar' },
  { iso2: 'TR', name: 'Türkiye', capital: 'Ankara', lat: 39.93, lon: 32.86, tz: 'Europe/Istanbul' },
  { iso2: 'EG', name: 'Egypt', capital: 'Cairo', lat: 30.04, lon: 31.24, tz: 'Africa/Cairo' },
  { iso2: 'ZA', name: 'South Africa', capital: 'Pretoria', lat: -25.75, lon: 28.19, tz: 'Africa/Johannesburg' },
  { iso2: 'NG', name: 'Nigeria', capital: 'Abuja', lat: 9.06, lon: 7.5, tz: 'Africa/Lagos' },
  { iso2: 'KE', name: 'Kenya', capital: 'Nairobi', lat: -1.29, lon: 36.82, tz: 'Africa/Nairobi' },
  { iso2: 'GB', name: 'United Kingdom', capital: 'London', lat: 51.51, lon: -0.13, tz: 'Europe/London' },
  { iso2: 'IE', name: 'Ireland', capital: 'Dublin', lat: 53.35, lon: -6.26, tz: 'Europe/Dublin' },
  { iso2: 'FR', name: 'France', capital: 'Paris', lat: 48.86, lon: 2.35, tz: 'Europe/Paris' },
  { iso2: 'DE', name: 'Germany', capital: 'Berlin', lat: 52.52, lon: 13.4, tz: 'Europe/Berlin' },
  { iso2: 'NL', name: 'Netherlands', capital: 'Amsterdam', lat: 52.37, lon: 4.9, tz: 'Europe/Amsterdam' },
  { iso2: 'ES', name: 'Spain', capital: 'Madrid', lat: 40.42, lon: -3.7, tz: 'Europe/Madrid' },
  { iso2: 'IT', name: 'Italy', capital: 'Rome', lat: 41.9, lon: 12.5, tz: 'Europe/Rome' },
  { iso2: 'SE', name: 'Sweden', capital: 'Stockholm', lat: 59.33, lon: 18.07, tz: 'Europe/Stockholm' },
  { iso2: 'NO', name: 'Norway', capital: 'Oslo', lat: 59.91, lon: 10.75, tz: 'Europe/Oslo' },
  { iso2: 'PL', name: 'Poland', capital: 'Warsaw', lat: 52.23, lon: 21.01, tz: 'Europe/Warsaw' },
  { iso2: 'RU', name: 'Russia', capital: 'Moscow', lat: 55.76, lon: 37.62, tz: 'Europe/Moscow' },
  { iso2: 'UA', name: 'Ukraine', capital: 'Kyiv', lat: 50.45, lon: 30.52, tz: 'Europe/Kyiv' },
  { iso2: 'US', name: 'United States', capital: 'Washington, D.C.', lat: 38.91, lon: -77.04, tz: 'America/New_York' },
  { iso2: 'CA', name: 'Canada', capital: 'Ottawa', lat: 45.42, lon: -75.7, tz: 'America/Toronto' },
  { iso2: 'MX', name: 'Mexico', capital: 'Mexico City', lat: 19.43, lon: -99.13, tz: 'America/Mexico_City' },
  { iso2: 'BR', name: 'Brazil', capital: 'Brasília', lat: -15.79, lon: -47.88, tz: 'America/Sao_Paulo' },
  { iso2: 'AR', name: 'Argentina', capital: 'Buenos Aires', lat: -34.6, lon: -58.38, tz: 'America/Argentina/Buenos_Aires' },
  { iso2: 'CL', name: 'Chile', capital: 'Santiago', lat: -33.45, lon: -70.67, tz: 'America/Santiago' },
  { iso2: 'AU', name: 'Australia', capital: 'Canberra', lat: -35.28, lon: 149.13, tz: 'Australia/Sydney' },
  { iso2: 'NZ', name: 'New Zealand', capital: 'Wellington', lat: -41.29, lon: 174.78, tz: 'Pacific/Auckland' },
];

export function countryByIso(iso2: string): Country | undefined {
  return COUNTRIES.find((c) => c.iso2 === iso2);
}

export function localTime(tz: string, date = new Date()): string {
  try {
    return new Intl.DateTimeFormat([], { timeZone: tz, hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(date);
  } catch {
    return '—';
  }
}

export function localDate(tz: string, date = new Date()): string {
  try {
    return new Intl.DateTimeFormat([], { timeZone: tz, weekday: 'short', month: 'short', day: 'numeric' }).format(date);
  } catch {
    return '—';
  }
}

export interface WeatherNow {
  temperature: number;
  humidity: number;
  wind: number;
  code: number;
  label: string;
  place: string;
  observedAt: string;
}

const WMO: Record<number, string> = {
  0: 'Clear sky', 1: 'Mainly clear', 2: 'Partly cloudy', 3: 'Overcast', 45: 'Fog', 48: 'Freezing fog',
  51: 'Light drizzle', 53: 'Drizzle', 55: 'Heavy drizzle', 61: 'Light rain', 63: 'Rain', 65: 'Heavy rain',
  71: 'Light snow', 73: 'Snow', 75: 'Heavy snow', 80: 'Rain showers', 81: 'Rain showers', 82: 'Violent showers',
  95: 'Thunderstorm', 96: 'Thunderstorm with hail', 99: 'Severe thunderstorm',
};

export async function fetchWeather(lat: number, lon: number, place: string): Promise<WeatherNow> {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&timezone=auto`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Weather provider returned HTTP ${res.status}`);
  const data = await res.json() as {
    current?: { temperature_2m?: number; relative_humidity_2m?: number; weather_code?: number; wind_speed_10m?: number; time?: string };
  };
  const c = data.current ?? {};
  return {
    temperature: Number(c.temperature_2m ?? NaN),
    humidity: Number(c.relative_humidity_2m ?? NaN),
    wind: Number(c.wind_speed_10m ?? NaN),
    code: Number(c.weather_code ?? -1),
    label: WMO[Number(c.weather_code)] ?? 'Unknown conditions',
    place,
    observedAt: c.time ?? new Date().toISOString(),
  };
}

export async function geocode(query: string): Promise<{ name: string; country: string; lat: number; lon: number } | null> {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=1&language=en&format=json`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Geocoding returned HTTP ${res.status}`);
  const data = await res.json() as { results?: { name: string; country?: string; latitude: number; longitude: number }[] };
  const first = data.results?.[0];
  if (!first) return null;
  return { name: first.name, country: first.country ?? '', lat: first.latitude, lon: first.longitude };
}

export interface NewsItem { title: string; url: string; points?: number; author?: string; at?: number }

export async function fetchNews(limit = 8): Promise<NewsItem[]> {
  const res = await fetch(`https://hn.algolia.com/api/v1/search?tags=front_page&hitsPerPage=${limit}`);
  if (!res.ok) throw new Error(`News provider returned HTTP ${res.status}`);
  const data = await res.json() as {
    hits?: { title?: string; story_title?: string; url?: string; objectID: string; points?: number; author?: string; created_at?: string }[];
  };
  return (data.hits ?? []).slice(0, limit).map((hit) => ({
    title: hit.title ?? hit.story_title ?? 'Untitled',
    url: hit.url ?? `https://news.ycombinator.com/item?id=${hit.objectID}`,
    points: hit.points,
    author: hit.author,
    at: hit.created_at ? Date.parse(hit.created_at) : undefined,
  }));
}
