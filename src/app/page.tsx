"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import {
  buildForecastDays,
  cities,
  getCity,
  isForecastBad,
  timeSlots,
  weatherDescription,
  weatherSymbol,
} from "@/lib/showings";
import type { CityId, ForecastDay, Showing, ShowingSlotForecast, TimeSlotId } from "@/lib/showings";

const WEATHER_CACHE_MS = 60 * 60 * 1000;
const weatherMemory = new Map<CityId, { savedAt: number; days: ForecastDay[] }>();

type ForecastResponse = {
  hourly?: { time?: string[]; temperature_2m?: number[]; precipitation_probability?: number[]; precipitation?: number[]; wind_speed_10m?: number[]; weather_code?: number[] };
  daily?: { time?: string[]; temperature_2m_max?: number[]; temperature_2m_min?: number[]; weather_code?: number[]; precipitation_probability_max?: number[]; precipitation_sum?: number[] };
};

async function getForecast(cityId: CityId, force = false): Promise<{ days: ForecastDay[]; stale: boolean }> {
  const cached = weatherMemory.get(cityId);
  if (!force && cached && Date.now() - cached.savedAt < WEATHER_CACHE_MS) return { days: cached.days, stale: false };
  try {
    const city = getCity(cityId);
    const params = new URLSearchParams({
      latitude: String(city.latitude), longitude: String(city.longitude),
      hourly: "temperature_2m,precipitation_probability,precipitation,wind_speed_10m,weather_code",
      daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum",
      forecast_days: "7", timezone: "America/Toronto", temperature_unit: "celsius", wind_speed_unit: "kmh",
    });
    const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`, { signal: AbortSignal.timeout(12000) });
    if (!response.ok) throw new Error(`Weather service returned ${response.status}.`);
    const days = buildForecastDays(await response.json() as ForecastResponse);
    if (!days.length || days.every((day) => !day.slots.length)) throw new Error("No daytime forecast is available for this city yet.");
    const next = { savedAt: Date.now(), days };
    weatherMemory.set(cityId, next);
    try { window.sessionStorage.setItem(`showing-weather:${cityId}`, JSON.stringify(next)); } catch { /* session storage can be disabled */ }
    return { days, stale: false };
  } catch (error) {
    // A manual refresh means the agent needs a live check. If that request fails,
    // don't make the old in-memory or session forecast look like the refresh worked.
    if (force) {
      if (error instanceof Error && error.message.includes("no daytime forecast")) throw error;
      throw new Error("Live weather is unavailable right now. Check your connection and try again.");
    }
    if (cached) return { days: cached.days, stale: true };
    try {
      const saved = window.sessionStorage.getItem(`showing-weather:${cityId}`);
      if (saved) {
        const parsed = JSON.parse(saved) as { savedAt: number; days: ForecastDay[] };
        weatherMemory.set(cityId, parsed);
        return { days: parsed.days, stale: true };
      }
    } catch { /* ignore invalid or unavailable local cache */ }
    if (error instanceof Error && error.message.includes("no daytime forecast")) throw error;
    throw new Error("Live weather is unavailable right now. Check your connection and try again.");
  }
}

async function savedApi<T>(apiKey: string, path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: { "x-api-key": apiKey, ...(init.body ? { "Content-Type": "application/json" } : {}), ...init.headers },
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result?.error?.message ?? "Could not reach the showing planner.");
  return result as T;
}

function Icon({ name, size = 18 }: { name: string; size?: number }) {
  const common = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true as const };
  const shapes: Record<string, ReactNode> = {
    pin: <><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></>,
    clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
    plus: <><path d="M12 5v14M5 12h14"/></>,
    close: <><path d="m6 6 12 12M18 6 6 18"/></>,
    refresh: <><path d="M20 7v5h-5M4 17v-5h5"/><path d="M5.6 9a7 7 0 0 1 11.7-2L20 12M4 12l2.7 5a7 7 0 0 0 11.7-2"/></>,
    arrow: <><path d="M5 12h14M13 6l6 6-6 6"/></>,
    home: <><path d="m3 11 9-8 9 8v9a1 1 0 0 1-1 1h-5v-7h-6v7H4a1 1 0 0 1-1-1z"/></>,
    trash: <><path d="M4 7h16M10 11v6M14 11v6M5 7l1 14h12l1-14M9 7V4h6v3"/></>,
    wind: <><path d="M3 8h12a3 3 0 1 0-3-3M2 12h17a3 3 0 1 1-3 3M4 16h7a3 3 0 1 1-3 3"/></>,
    drop: <><path d="M12 3s7 7.4 7 12a7 7 0 0 1-14 0c0-4.6 7-12 7-12Z"/><path d="M9 16a3 3 0 0 0 3 2"/></>,
  };
  return <svg {...common}>{shapes[name] ?? shapes.home}</svg>;
}

function formatDay(date: string, options: Intl.DateTimeFormatOptions = { weekday: "short", month: "short", day: "numeric" }) {
  return new Intl.DateTimeFormat("en-CA", { ...options, timeZone: "America/Toronto" }).format(new Date(`${date}T12:00:00Z`));
}

function todayToronto() {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function slotIsUpcoming(date: string, id: TimeSlotId) {
  if (date > todayToronto()) return true;
  if (date < todayToronto()) return false;
  const currentHour = Number(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", hour: "2-digit", hourCycle: "h23" }).format(new Date()));
  return timeSlots.find((slot) => slot.id === id)!.startHour > currentHour;
}

function scoreLabel(score: number) { return score >= 80 ? "Lovely conditions" : score >= 60 ? "Fair conditions" : "Weather watch"; }
function scoreTone(score: number) { return score >= 80 ? "good" : score >= 55 ? "fair" : "poor"; }

export default function Home() {
  const [cityId, setCityId] = useState<CityId>("brampton");
  const [forecast, setForecast] = useState<ForecastDay[]>([]);
  const [selectedDate, setSelectedDate] = useState("");
  const [weatherLoading, setWeatherLoading] = useState(true);
  const [weatherError, setWeatherError] = useState("");
  const [staleWeather, setStaleWeather] = useState(false);
  const [workspaceKey, setWorkspaceKey] = useState("");
  const [keyInput, setKeyInput] = useState("");
  const [keyModal, setKeyModal] = useState(false);
  const [pendingForm, setPendingForm] = useState(false);
  const [saved, setSaved] = useState<Showing[]>([]);
  const [savedForecasts, setSavedForecasts] = useState<Record<string, ForecastDay[]>>({});
  const [savedLoading, setSavedLoading] = useState(false);
  const [savedError, setSavedError] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [removingId, setRemovingId] = useState("");
  const [toast, setToast] = useState("");
  const [formError, setFormError] = useState("");
  const [form, setForm] = useState({ address: "", city: "brampton" as CityId, date: "", time: "10-12" as TimeSlotId, agent: "" });

  const selectedCity = getCity(cityId);
  const selectedDay = forecast.find((day) => day.date === selectedDate) ?? forecast[0];
  const topPicks = useMemo(() => forecast.flatMap((day) => day.slots.filter((slot) => slotIsUpcoming(day.date, slot.id)).map((slot) => ({ ...slot, date: day.date }))).sort((a, b) => b.score - a.score).slice(0, 3), [forecast]);

  const loadWeather = useCallback(async (target: CityId, force = false) => {
    setWeatherLoading(true); setWeatherError("");
    try {
      const result = await getForecast(target, force);
      setForecast(result.days); setStaleWeather(result.stale);
      setSelectedDate((current) => result.days.some((day) => day.date === current) ? current : result.days[0]?.date ?? "");
      if (result.stale) setWeatherError("Live forecast is taking a while. Showing the last forecast saved on this device.");
    } catch (error) {
      setForecast([]); setStaleWeather(false); setWeatherError(error instanceof Error ? error.message : "Live weather is unavailable right now. Check your connection and try again.");
    } finally { setWeatherLoading(false); }
  }, []);

  const loadSaved = useCallback(async () => {
    if (!workspaceKey) { setSaved([]); setSavedForecasts({}); return; }
    setSavedLoading(true); setSavedError("");
    try {
      const result = await savedApi<{ data: Showing[] }>(workspaceKey, "/api/showings");
      setSaved(result.data);
      const uniqueCities = [...new Set(result.data.map((showing) => showing.city))];
      const pairs = await Promise.all(uniqueCities.map(async (id) => {
        try { return [id, (await getForecast(id)).days] as const; } catch { return [id, []] as const; }
      }));
      setSavedForecasts(Object.fromEntries(pairs));
    } catch (error) {
      setSavedError(error instanceof Error ? error.message : "Could not load saved showings.");
    } finally { setSavedLoading(false); }
  }, [workspaceKey]);

  useEffect(() => {
    const timeout = window.setTimeout(() => { void loadWeather(cityId); }, 0);
    return () => window.clearTimeout(timeout);
  }, [cityId, loadWeather]);

  useEffect(() => {
    const key = window.sessionStorage.getItem("leads_api_key") ?? "";
    const timeout = window.setTimeout(() => { setKeyInput(key); setWorkspaceKey(key); }, 0);
    return () => window.clearTimeout(timeout);
  }, []);

  useEffect(() => {
    const timeout = window.setTimeout(() => { void loadSaved(); }, 0);
    return () => window.clearTimeout(timeout);
  }, [loadSaved]);

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(""), 3500);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  function openSaveForm(day = selectedDate, slot: TimeSlotId = "10-12") {
    setFormError("");
    const requestedDay = forecast.find((item) => item.date === day && item.slots.some((entry) => slotIsUpcoming(item.date, entry.id)));
    const firstFutureDay = requestedDay ?? forecast.find((item) => item.slots.some((entry) => slotIsUpcoming(item.date, entry.id)));
    const date = firstFutureDay?.date ?? day ?? forecast[0]?.date ?? todayToronto();
    const chosenSlot = firstFutureDay?.slots.find((entry) => entry.id === slot && slotIsUpcoming(date, entry.id))?.id ?? firstFutureDay?.slots.find((entry) => slotIsUpcoming(date, entry.id))?.id ?? slot;
    setForm((current) => ({ ...current, city: cityId, date, time: chosenSlot }));
    if (!workspaceKey) { setPendingForm(true); setKeyModal(true); return; }
    setFormOpen(true);
  }

  function connectWorkspace(event: FormEvent) {
    event.preventDefault();
    const key = keyInput.trim();
    if (!key) return;
    window.sessionStorage.setItem("leads_api_key", key);
    setWorkspaceKey(key); setKeyModal(false);
    if (pendingForm) { setFormOpen(true); setPendingForm(false); }
  }

  async function submitShowing(event: FormEvent) {
    event.preventDefault(); setSaving(true); setFormError("");
    const day = savedForecasts[form.city]?.find((item) => item.date === form.date) ?? (form.city === cityId ? forecast.find((item) => item.date === form.date) : undefined);
    const slot = day?.slots.find((item) => item.id === form.time);
    try {
      await savedApi(workspaceKey, "/api/showings", {
        method: "POST",
        body: JSON.stringify({
          property_address: form.address.trim(), city: form.city, showing_date: form.date,
          time_slot: form.time, agent_name: form.agent.trim(),
          forecast_score_at_booking: slot?.score ?? null,
          forecast_summary_at_booking: slot?.reason ?? null,
        }),
      });
      setFormOpen(false); setToast("Showing saved for your team."); void loadSaved();
    } catch (error) { setFormError(error instanceof Error ? error.message : "Could not save this showing."); }
    finally { setSaving(false); }
  }

  async function removeShowing(id: string) {
    setRemovingId(id); setSavedError("");
    try {
      await savedApi(workspaceKey, `/api/showings/${id}`, { method: "DELETE" });
      setSaved((current) => current.filter((item) => item.id !== id)); setToast("Showing removed from the schedule.");
    } catch (error) { setSavedError(error instanceof Error ? error.message : "Could not remove this showing."); }
    finally { setRemovingId(""); }
  }

  function connectOrDisconnect() {
    if (workspaceKey) {
      window.sessionStorage.removeItem("leads_api_key"); setWorkspaceKey(""); setKeyInput(""); setSaved([]); setSavedForecasts({});
      setToast("Team schedule disconnected on this device.");
    } else setKeyModal(true);
  }

  return (
    <main className="planner-app">
      <header className="planner-header">
        <a className="planner-brand" href="#top" aria-label="OpenDoor home"><span className="planner-brand-mark"><Icon name="home" size={19}/></span><span><b>opendoor</b><small>SHOWING PLANNER</small></span></a>
        <div className="header-weather-note"><span className="header-live-dot"/> WEEK-AHEAD WEATHER <i/> GREATER TORONTO AREA</div>
        <button className={`team-button ${workspaceKey ? "connected" : ""}`} onClick={connectOrDisconnect}><span className="team-button-dot"/>{workspaceKey ? "Team schedule connected" : "Connect team schedule"}</button>
      </header>

      <div className="planner-content" id="top">
        <section className="planner-hero">
          <div className="hero-copy"><div className="planner-eyebrow"><span/> WEATHER-WISE SHOWINGS</div><h1>A better day to<br/><em>open the door.</em></h1><p>Make the most of every showing with a little help from the forecast.</p></div>
          <div className="city-select-card"><span className="city-select-icon"><Icon name="pin" size={19}/></span><label htmlFor="city-picker"><small>YOUR MARKET</small><select id="city-picker" value={cityId} onChange={(event) => { setCityId(event.target.value as CityId); setForecast([]); setSelectedDate(""); }} aria-label="Choose a GTA city">{cities.map((city) => <option value={city.id} key={city.id}>{city.name}, {city.region}</option>)}</select></label><span className="select-chevron">⌄</span></div>
        </section>

        <section className="weather-board" id="week-forecast" aria-label={`Weather forecast for ${selectedCity.name}`}>
          <div className="weather-board-top"><div><span className="section-kicker">THE WEEK AHEAD</span><h2>{selectedCity.name}<span>, Ontario</span></h2></div><button className="refresh-button" onClick={() => void loadWeather(cityId, true)} disabled={weatherLoading}><Icon name="refresh" size={15}/>{weatherLoading ? "Updating" : "Refresh forecast"}</button></div>
          {weatherError && <div className={`weather-message ${staleWeather ? "stale-message" : "error-message"}`} role="status"><span>{staleWeather ? "◷" : "!"}</span><p>{weatherError}</p>{!staleWeather && <button onClick={() => void loadWeather(cityId, true)}>Try again</button>}</div>}
          {weatherLoading && !forecast.length ? <div className="weather-skeleton"><div className="skeleton-line wide"/><div className="skeleton-days">{Array.from({ length: 7 }, (_, i) => <div className="skeleton-day" key={i}/>)}</div><div className="skeleton-slot"/></div> : forecast.length > 0 ? <>
            <div className="week-strip">{forecast.map((day, index) => <button className={`day-tile ${selectedDay?.date === day.date ? "selected" : ""}`} key={day.date} onClick={() => setSelectedDate(day.date)}><span className="day-name">{index === 0 ? "Today" : formatDay(day.date, { weekday: "short" })}</span><b className="day-date">{formatDay(day.date, { month: "short", day: "numeric" })}</b><span className="day-weather">{weatherSymbol(day.code)}</span><span className="day-temperatures"><b>{day.high}°</b><i>{day.low}°</i></span><span className="day-rain"><Icon name="drop" size={12}/>{day.rainChance}%</span></button>)}</div>
            {selectedDay && <div className="selected-day-panel"><div className="selected-day-overview"><div className="selected-date"><span className="selected-weather-symbol">{weatherSymbol(selectedDay.code)}</span><div><span>{formatDay(selectedDay.date, { weekday: "long", month: "long", day: "numeric" })}</span><b>{weatherDescription(selectedDay.code)}</b></div></div><div className="day-weather-metrics"><div><span>High / low</span><b>{selectedDay.high}° <i>/</i> {selectedDay.low}°C</b></div><div><span>Rain chance</span><b><Icon name="drop" size={14}/>{selectedDay.rainChance}%</b></div><div><span>Wind</span><b><Icon name="wind" size={15}/>{Math.max(...selectedDay.slots.map((slot) => slot.wind), 0)} <i>km/h</i></b></div></div></div>
              <div className="slots-heading"><div><span className="section-kicker">PICK YOUR TIME</span><p>Ranked from best to least ideal for a showing</p></div><span className="toronto-time"><Icon name="clock" size={13}/> All times Toronto time</span></div>
              <div className="slot-list">{selectedDay.slots.filter((slot) => slotIsUpcoming(selectedDay.date, slot.id)).length ? [...selectedDay.slots].filter((slot) => slotIsUpcoming(selectedDay.date, slot.id)).sort((a, b) => b.score - a.score).map((slot, index) => <div className={`slot-row ${index === 0 && slot.score >= 55 ? "slot-best" : ""}`} key={slot.id}><span className="slot-rank">{index === 0 && slot.score >= 55 ? "✦" : String(index + 1).padStart(2, "0")}</span><div className="slot-time"><b>{slot.label}</b><small>{slot.reason}</small></div><div className={`slot-score ${scoreTone(slot.score)}`}><b>{slot.score}</b><small>{scoreLabel(slot.score)}</small></div><button className="slot-book" onClick={() => openSaveForm(selectedDay.date, slot.id)}><Icon name="plus" size={15}/><span>Plan</span></button></div>) : <div className="passed-slots">Today’s showing times have passed. Choose another day in the week ahead.</div>}</div>
            </div>}
          </> : <div className="weather-empty"><span>☁️</span><b>Forecast isn’t available just yet</b><p>Check your connection and try again in a moment.</p></div>}
          <div className="weather-attribution">Forecast by <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a><span>•</span> Updated at most once an hour</div>
        </section>

        <section className="top-picks-section"><div className="section-heading"><div><span className="planner-eyebrow"><span/> THE SUNNY SIDE</span><h2>Best bets this week</h2><p>Our top-rated slots across the next seven days.</p></div><span className="recommendation-note">A little sunshine goes a long way <span>☀</span></span></div>
          {weatherLoading && !forecast.length ? <div className="pick-skeletons"><i/><i/><i/></div> : topPicks.length ? <div className="pick-grid">{topPicks.map((pick, index) => <button className="pick-card" key={`${pick.date}-${pick.id}`} onClick={() => { setSelectedDate(pick.date); document.getElementById("week-forecast")?.scrollIntoView({ behavior: "smooth", block: "start" }); }}><span className={`pick-number pick-${index + 1}`}>{index === 0 ? "TOP PICK" : `PICK 0${index + 1}`}</span><span className="pick-weather">{weatherSymbol(pick.code)}</span><b className="pick-date">{formatDay(pick.date, { weekday: "long", month: "short", day: "numeric" })}</b><span className="pick-time"><Icon name="clock" size={14}/>{pick.label}</span><span className="pick-reason">{pick.reason}</span><span className={`pick-rating ${scoreTone(pick.score)}`}>{pick.score}<small>/100</small></span></button>)}</div> : <div className="no-picks">Recommendations will appear when the forecast loads.</div>}
        </section>

        <section className="saved-section" id="team-schedule"><div className="section-heading saved-heading"><div><span className="planner-eyebrow"><span/> THE TEAM CALENDAR</span><h2>Planned showings <span className="saved-count">{workspaceKey ? saved.length : "—"}</span></h2><p>One shared schedule, with a weather check for every address.</p></div><button className="save-showing-button" onClick={() => openSaveForm()}><Icon name="plus" size={17}/> Plan a showing</button></div>
          {savedError && <div className="weather-message error-message" role="alert"><span>!</span><p>{savedError}</p><button onClick={() => { setSavedError(""); void loadSaved(); }}>Retry</button></div>}
          {!workspaceKey ? <div className="schedule-connect"><span className="schedule-connect-icon"><Icon name="calendar" size={20}/></span><div><b>Connect your team schedule</b><p>Use your workspace key to save plans and see upcoming showings from your team.</p></div><button onClick={() => setKeyModal(true)}>Connect <Icon name="arrow" size={14}/></button></div> : savedLoading && !saved.length ? <div className="schedule-empty"><span className="loading-orbit"/><p>Loading your team’s showings…</p></div> : saved.length ? <div className="showing-list">{saved.map((showing) => <SavedShowingCard key={showing.id} showing={showing} days={savedForecasts[showing.city] ?? []} removing={removingId === showing.id} onRemove={() => void removeShowing(showing.id)}/>)}</div> : <div className="schedule-empty"><span className="empty-calendar"><Icon name="calendar" size={23}/></span><b>Your team calendar is clear</b><p>Save a planned showing and we’ll keep an eye on the forecast.</p><button onClick={() => openSaveForm()}>Plan your first showing <Icon name="arrow" size={14}/></button></div>}
        </section>

        <footer className="planner-footer"><span>Made for the moments that make a house feel like home.</span><span>Weather data from Open-Meteo <i>·</i> Times shown in America/Toronto</span></footer>
      </div>

      {keyModal && <div className="planner-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) { setKeyModal(false); setPendingForm(false); } }}><form className="workspace-modal" onSubmit={connectWorkspace}><button className="modal-close" type="button" aria-label="Close" onClick={() => { setKeyModal(false); setPendingForm(false); }}><Icon name="close"/></button><span className="modal-emblem"><Icon name="calendar" size={20}/></span><div className="planner-eyebrow centered"><span/> TEAM SCHEDULE</div><h2>Connect your team</h2><p>Your workspace key lets agents share upcoming showings. It stays in this browser session.</p><label className="planner-field">Workspace key<input type="password" autoFocus value={keyInput} onChange={(event) => setKeyInput(event.target.value)} placeholder="Paste your workspace key"/></label><button className="planner-primary full-button" type="submit">Connect schedule <Icon name="arrow" size={15}/></button><small className="modal-footnote">Your key travels over HTTPS with each schedule request.</small></form></div>}

      {formOpen && <div className="planner-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setFormOpen(false); }}><form className="showing-modal" onSubmit={submitShowing}><div className="showing-modal-head"><span className="modal-emblem"><Icon name="home" size={20}/></span><button className="modal-close" type="button" aria-label="Close" onClick={() => setFormOpen(false)}><Icon name="close"/></button><div className="planner-eyebrow"><span/> ADD TO THE CALENDAR</div><h2>Plan a showing</h2><p>We’ll keep an eye on the forecast as the date gets closer.</p></div><div className="showing-form-grid"><label className="planner-field full-field">Property address<input required maxLength={250} placeholder="e.g. 42 Willow Park Drive" value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })}/></label><label className="planner-field">City<select value={form.city} onChange={(event) => setForm({ ...form, city: event.target.value as CityId })}>{cities.map((city) => <option key={city.id} value={city.id}>{city.name}</option>)}</select></label><label className="planner-field">Date<input type="date" required min={todayToronto()} max={(() => { const max = new Date(`${todayToronto()}T12:00:00Z`); max.setUTCDate(max.getUTCDate() + 90); return max.toISOString().slice(0, 10); })()} value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })}/></label><label className="planner-field">Time slot<select value={form.time} onChange={(event) => setForm({ ...form, time: event.target.value as TimeSlotId })}>{timeSlots.map((slot) => <option key={slot.id} value={slot.id}>{slot.label}</option>)}</select></label><label className="planner-field">Agent name<input required maxLength={100} placeholder="Who’s hosting?" value={form.agent} onChange={(event) => setForm({ ...form, agent: event.target.value })}/></label></div>{formError && <div className="form-error" role="alert">{formError}</div>}<div className="showing-modal-actions"><span><Icon name="clock" size={14}/> Toronto local time</span><button className="planner-quiet" type="button" onClick={() => setFormOpen(false)}>Cancel</button><button className="planner-primary" disabled={saving}>{saving ? "Saving…" : <><Icon name="calendar" size={15}/> Save showing</>}</button></div></form></div>}
      {toast && <div className="planner-toast"><span>✓</span>{toast}</div>}
    </main>
  );
}

function SavedShowingCard({ showing, days, removing, onRemove }: { showing: Showing; days: ForecastDay[]; removing: boolean; onRemove: () => void }) {
  const day = days.find((item) => item.date === showing.showing_date);
  const slot: ShowingSlotForecast | undefined = day?.slots.find((item) => item.id === showing.time_slot);
  const bookingGood = showing.forecast_score_at_booking !== null && !isForecastBad(showing.forecast_score_at_booking);
  const turnedBad = Boolean(slot && bookingGood && isForecastBad(slot.score));
  const slotLabel = timeSlots.find((item) => item.id === showing.time_slot)?.label ?? showing.time_slot;
  const city = getCity(showing.city);
  return <article className={`showing-card ${turnedBad ? "showing-card-alert" : ""}`}><div className="showing-date-block"><span>{formatDay(showing.showing_date, { month: "short" }).toUpperCase()}</span><b>{formatDay(showing.showing_date, { day: "numeric" })}</b><small>{formatDay(showing.showing_date, { weekday: "short" })}</small></div><div className="showing-main"><div className="showing-address-line"><b>{showing.property_address}</b><span className="showing-city"><Icon name="pin" size={12}/>{city.name}</span></div><div className="showing-details"><span><Icon name="clock" size={13}/>{slotLabel}</span><span><span className="agent-dot">{showing.agent_name.split(/\s+/).map((word) => word[0]).slice(0, 2).join("").toUpperCase()}</span>{showing.agent_name}</span></div></div><div className="showing-forecast">{slot ? <><span className={`forecast-status ${turnedBad ? "forecast-bad" : scoreTone(slot.score)}`}><span>{turnedBad ? "⚠" : weatherSymbol(slot.code)}</span>{turnedBad ? "Forecast turned bad" : scoreLabel(slot.score)}</span><small>{slot.reason}</small>{turnedBad && <small className="score-change">Booked at {showing.forecast_score_at_booking}/100 · now {slot.score}/100</small>}</> : <><span className="forecast-status forecast-pending"><span>◷</span>Forecast coming soon</span><small>{showing.forecast_summary_at_booking ?? "We’ll check again as the date gets closer."}</small></>}</div><button className="remove-showing" title="Remove showing" aria-label={`Remove showing for ${showing.property_address}`} onClick={onRemove} disabled={removing}><Icon name="trash" size={16}/></button></article>;
}
