# OpenDoor Showing Planner

A weather-aware open-house planner for realtors in the Greater Toronto Area. Choose Brampton, Mississauga, Toronto, Vaughan, Oakville, or Milton; compare a seven-day forecast and four daytime showing windows; then save a property showing to the team calendar and watch for a forecast that has turned unfavorable.

The browser calls the free [Open-Meteo Forecast API](https://open-meteo.com/en/docs) directly. It needs no weather API key. Supabase Postgres stores planned showings. The original authenticated Leads API remains available at `/api/leads`.

## Run locally

Requirements: Node.js 22.6 or later and a Supabase project.

1. Create a Supabase project.
2. Run both SQL migrations in the Supabase SQL Editor, in order: copy the **contents** of `supabase/migrations/001_create_leads.sql` and run them, then copy the **contents** of `supabase/migrations/002_saved_showings.sql` and run them. Pasting a local filename into the SQL Editor does not execute that file.
3. Copy `.env.example` to `.env.local`. Set `SUPABASE_URL`, the server-only `SUPABASE_SERVICE_ROLE_KEY`, and a random `LEADS_API_KEY`. Never commit `.env.local` or expose the service role key.
4. Run `npm install`, then `npm run dev`; open [http://localhost:3000](http://localhost:3000).
5. Weather forecasts work without connecting a team key. To see or save shared showings, choose **Connect team schedule** and enter the `LEADS_API_KEY` value (without the `LEADS_API_KEY=` label).

Generate a workspace key in PowerShell using a .NET-compatible RNG:

```powershell
$bytes = New-Object byte[] 32
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$rng.GetBytes($bytes)
[Convert]::ToBase64String($bytes)
$rng.Dispose()
```

## Weather recommendations

- The forecast requests hourly temperature, precipitation probability and amount, wind speed, and weather code, plus daily high/low. `timezone=America/Toronto` is sent to Open-Meteo, so forecast grouping and showing slots use Toronto local time, including daylight-saving changes.
- Each 2-hour slot starts from 100 points. The score subtracts `0.58 ×` the highest hourly rain probability, `8 ×` the two-hour precipitation total in mm, and `1.2 ×` wind km/h above 20. It also penalizes temperatures below 5°C or above 29°C, snow/showers, and thunderstorms. Scores are clamped to 0–100. It is a practical planning heuristic, not a guarantee of weather or attendance.
- A score below 55 is a weather watch. A saved plan is specifically flagged **Forecast turned bad** only when it was booked at 55 or above and the latest forecast has fallen below 55. If the date is beyond Open-Meteo's seven-day horizon, the app says the forecast is coming soon and saves without a baseline score.
- Forecasts are kept in an in-memory and per-tab session cache for up to one hour, so changing between cities does not repeatedly call Open-Meteo. A manual refresh bypasses the fresh cache. If the request fails, the app shows the last cached forecast with a stale notice; with no cache, it shows an error and retry action.
- Saved showings are retained in Supabase, shared by team members using the same workspace API key, and automatically listed from today's date in Toronto through future dates. Showings can be scheduled up to 90 days ahead; forecast alerts become available when the date enters the seven-day forecast window.

## API

Every `/api/showings` and `/api/leads` endpoint requires `x-api-key: <LEADS_API_KEY>`. The Supabase service role key stays on the server; row-level security is enabled and browser roles have no direct table access.

### Showings

- `GET /api/showings` — list upcoming team showings in date order.
- `POST /api/showings` — save `property_address`, `city`, `showing_date`, `time_slot`, and `agent_name`; optional booking forecast score and summary are kept for later comparison.
- `DELETE /api/showings/{id}` — remove a planned showing.

The supported city IDs are `brampton`, `mississauga`, `toronto`, `vaughan`, `oakville`, and `milton`. Supported time slot IDs are `10-12`, `12-14`, `14-16`, and `16-18` (all Toronto local time).

Example:

```bash
curl -X POST http://localhost:3000/api/showings \
  -H "x-api-key: $LEADS_API_KEY" -H "Content-Type: application/json" \
  -d '{"property_address":"42 Willow Park Drive","city":"brampton","showing_date":"2026-12-05","time_slot":"10-12","agent_name":"Sam Jordan","forecast_score_at_booking":88,"forecast_summary_at_booking":"Dry, 18°C, light wind"}'
```

### Leads API

The previous assessment API remains in place: `POST /api/leads`, `GET /api/leads` (status/source filtering and pagination), `GET /api/leads/{id}`, and `PATCH /api/leads/{id}` (status and/or append a note). See `supabase/migrations/001_create_leads.sql`; all routes use the same `x-api-key` and shared Supabase project.

## Tests

Run `npm test`. The built-in Node test runner covers Canadian phone normalization and lead input checks, GTA city/time slot coverage, weather scoring, unfavorable-weather threshold behavior, and conversion of hourly forecasts into Toronto daytime slots. The saved-showing API and Supabase migrations should also be exercised against the configured project.

Run `npm run lint` and `npm run build` before deploying.

For a timed realtor demo, blocked-weather walkthrough, code tour, and recommendation explanation, see [`DEMO_GUIDE.md`](DEMO_GUIDE.md).

## Deploy

Deploy to Vercel and set `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `LEADS_API_KEY` as server environment variables. Do not use a `NEXT_PUBLIC_` prefix for secrets. Run both migrations against the connected Supabase project before testing saved showings. The weather API requires no additional key or environment variable.
