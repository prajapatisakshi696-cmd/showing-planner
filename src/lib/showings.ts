export const cities = [
  { id: "brampton", name: "Brampton", region: "Ontario", latitude: 43.7315, longitude: -79.7624 },
  { id: "mississauga", name: "Mississauga", region: "Ontario", latitude: 43.589, longitude: -79.6441 },
  { id: "toronto", name: "Toronto", region: "Ontario", latitude: 43.6532, longitude: -79.3832 },
  { id: "vaughan", name: "Vaughan", region: "Ontario", latitude: 43.8561, longitude: -79.5085 },
  { id: "oakville", name: "Oakville", region: "Ontario", latitude: 43.4675, longitude: -79.6877 },
  { id: "milton", name: "Milton", region: "Ontario", latitude: 43.5183, longitude: -79.8774 },
] as const;

export type CityId = (typeof cities)[number]["id"];
export const timeSlots = [
  { id: "10-12", label: "10 AM – 12 PM", startHour: 10 },
  { id: "12-14", label: "12 PM – 2 PM", startHour: 12 },
  { id: "14-16", label: "2 PM – 4 PM", startHour: 14 },
  { id: "16-18", label: "4 PM – 6 PM", startHour: 16 },
] as const;
export type TimeSlotId = (typeof timeSlots)[number]["id"];

export type ForecastHour = {
  time: string;
  temperature_2m: number;
  precipitation_probability: number;
  precipitation: number;
  wind_speed_10m: number;
  weather_code: number;
};
export type ShowingSlotForecast = {
  id: TimeSlotId;
  label: string;
  score: number;
  temperature: number;
  rainChance: number;
  precipitation: number;
  wind: number;
  code: number;
  reason: string;
};
export type ForecastDay = {
  date: string;
  high: number;
  low: number;
  code: number;
  rainChance: number;
  precipitation: number;
  slots: ShowingSlotForecast[];
};
export type Showing = {
  id: string;
  property_address: string;
  city: CityId;
  showing_date: string;
  time_slot: TimeSlotId;
  agent_name: string;
  forecast_score_at_booking: number | null;
  forecast_summary_at_booking: string | null;
  created_at: string;
};

export function isCityId(value: unknown): value is CityId {
  return typeof value === "string" && cities.some((city) => city.id === value);
}

export function isTimeSlotId(value: unknown): value is TimeSlotId {
  return typeof value === "string" && timeSlots.some((slot) => slot.id === value);
}

export function getCity(id: CityId) {
  return cities.find((city) => city.id === id)!;
}

export function weatherDescription(code: number): string {
  if (code === 0) return "Clear skies";
  if (code === 1) return "Mostly clear";
  if (code === 2) return "Partly cloudy";
  if (code === 3) return "Overcast";
  if (code === 45 || code === 48) return "Foggy";
  if (code >= 51 && code <= 57) return "Light drizzle";
  if (code >= 61 && code <= 67) return code >= 65 ? "Heavy rain" : "Rain";
  if (code >= 71 && code <= 77) return "Snow";
  if (code >= 80 && code <= 82) return code === 80 ? "Light showers" : "Showers";
  if (code >= 85 && code <= 86) return "Snow showers";
  if (code >= 95) return "Thunderstorms";
  return "Mixed skies";
}

export function weatherSymbol(code: number): string {
  if (code === 0) return "☀️";
  if (code <= 2) return "🌤️";
  if (code === 3) return "☁️";
  if (code === 45 || code === 48) return "🌫️";
  if (code >= 71 && code <= 86) return "❄️";
  if (code >= 95) return "⛈️";
  if (code >= 51) return "🌧️";
  return "🌥️";
}

export function scoreShowingSlot(hours: ForecastHour[]) {
  const temperature = hours.reduce((sum, hour) => sum + hour.temperature_2m, 0) / Math.max(hours.length, 1);
  const rainChance = Math.max(...hours.map((hour) => hour.precipitation_probability), 0);
  const precipitation = hours.reduce((sum, hour) => sum + hour.precipitation, 0);
  const wind = Math.max(...hours.map((hour) => hour.wind_speed_10m), 0);
  const code = hours.reduce((worst, hour) => weatherSeverity(hour.weather_code) > weatherSeverity(worst) ? hour.weather_code : worst, 0);
  let score = 100 - rainChance * 0.58 - precipitation * 8 - Math.max(0, wind - 20) * 1.2;
  if (temperature < 5) score -= (5 - temperature) * 1.7;
  if (temperature > 29) score -= (temperature - 29) * 2;
  if (code >= 95) score -= 15;
  else if (code >= 71 && code <= 86) score -= 10;
  else if (code >= 51) score -= 8;
  score = Math.round(Math.max(0, Math.min(100, score)));
  const windText = wind < 15 ? "light wind" : wind < 28 ? "some breeze" : "windy";
  const rainText = rainChance < 20 && precipitation < 0.2 ? "Dry" : `${rainChance}% chance of showers`;
  const tempText = `${Math.round(temperature)}°C`;
  return {
    score,
    temperature: Math.round(temperature),
    rainChance,
    precipitation: Math.round(precipitation * 10) / 10,
    wind: Math.round(wind),
    code,
    reason: `${rainText}, ${tempText}, ${windText}`,
  };
}

function weatherSeverity(code: number) {
  if (code >= 95) return 5;
  if (code >= 71 && code <= 86) return 4;
  if (code >= 61 && code <= 67 || code >= 80 && code <= 82) return 3;
  if (code >= 51 && code <= 57) return 2;
  if (code >= 45 && code <= 48) return 1;
  return 0;
}

export function buildForecastDays(raw: {
  hourly?: { time?: string[]; temperature_2m?: number[]; precipitation_probability?: number[]; precipitation?: number[]; wind_speed_10m?: number[]; weather_code?: number[] };
  daily?: { time?: string[]; temperature_2m_max?: number[]; temperature_2m_min?: number[]; weather_code?: number[]; precipitation_probability_max?: number[]; precipitation_sum?: number[] };
}): ForecastDay[] {
  const hourly = raw.hourly;
  const daily = raw.daily;
  if (!hourly?.time?.length || !daily?.time?.length) throw new Error("The forecast service returned no data for this city.");
  const dailyCount = Math.min(daily.time.length, daily.temperature_2m_max?.length ?? 0, daily.temperature_2m_min?.length ?? 0, daily.weather_code?.length ?? 0);
  return daily.time.slice(0, dailyCount).map((date, index) => {
    const slots = timeSlots.flatMap((slot) => {
      const first = hourly.time!.findIndex((time) => time.startsWith(`${date}T${String(slot.startHour).padStart(2, "0")}:`));
      const readings = first < 0 ? [] : [first, first + 1].map((i) => ({
        time: hourly.time![i],
        temperature_2m: hourly.temperature_2m?.[i] ?? Number.NaN,
        precipitation_probability: hourly.precipitation_probability?.[i] ?? 0,
        precipitation: hourly.precipitation?.[i] ?? 0,
        wind_speed_10m: hourly.wind_speed_10m?.[i] ?? 0,
        weather_code: hourly.weather_code?.[i] ?? 0,
      })).filter((hour) => hour.time);
      if (!readings.length || readings.some((hour) => !Number.isFinite(hour.temperature_2m))) return [];
      return [{ id: slot.id, label: slot.label, ...scoreShowingSlot(readings) }];
    });
    return {
      date,
      high: Math.round(daily.temperature_2m_max![index]),
      low: Math.round(daily.temperature_2m_min![index]),
      code: daily.weather_code![index],
      rainChance: daily.precipitation_probability_max?.[index] ?? 0,
      precipitation: daily.precipitation_sum?.[index] ?? 0,
      slots,
    };
  });
}

export function isForecastBad(score: number) {
  return score < 55;
}

export function torontoToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}
