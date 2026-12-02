# OpenDoor — Showing Day Planner

**White & Gold AI Solutions — Software Developer Assessment: Task 2 (Showing Day Planner)**

OpenDoor helps Greater Toronto Area realtors choose weather-aware showing times and share planned showings with their team.

## Project and demo links

- **Author:** Sakshi Prajapati · **Email:** prajapatisakshi696@gmail.com
- **Live app (Vercel):** `TODO — paste your deployed URL here`
- **Video walkthrough (5–10 minutes, camera on):** `TODO — paste your video URL here`
- **GitHub:** [github.com/prajapatisakshi696-cmd/showing-planner](https://github.com/prajapatisakshi696-cmd/showing-planner)

> Replace both TODOs with real public URLs before you submit. The Vercel and video URLs were not available in this repository, so they are not guessed here.

## Run locally

Requires Node.js 22.6+ and a Supabase project. Copy `.env.example` to `.env.local` and set `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and a random `LEADS_API_KEY`. In Supabase SQL Editor, run the contents of `supabase/migrations/001_create_leads.sql` and then `002_saved_showings.sql`. Keep `.env.local` private. Then run:

```bash
npm install
npm run dev
```

Open the local URL printed by Next.js (usually `http://localhost:3000`). To share and save showings, click **Connect team schedule** and enter the `LEADS_API_KEY` value. Weather works without a key. Run the automated tests with:

```bash
npm test
```

## Weather rules and caching

The app supports Brampton, Mississauga, Toronto, Vaughan, Oakville, and Milton. It requests seven days of hourly and daily weather from Open-Meteo using `America/Toronto`, so all four two-hour slots (10 AM–12 PM, 12–2 PM, 2–4 PM, and 4–6 PM) use Toronto local time.

Each slot starts at 100 points. Rain chance, precipitation, wind above 20 km/h, temperatures below 5°C or above 29°C, snow, showers, and thunderstorms lower the score. A score below 55 is a weather watch. A saved showing is flagged **Forecast turned bad** when its booking score was at least 55 and its current score is below 55. These simple rules help agents compare slots; they do not predict attendance or guarantee conditions.

Forecasts are cached in memory and in the current browser tab for up to one hour. A normal city load reuses a fresh cached forecast; otherwise it calls Open-Meteo. Manual **Refresh forecast** bypasses the cache and makes a live request. If that request fails, the app clears the displayed forecast and offers **Try again**. On an automatic load, a saved forecast may be shown with a stale-data notice. Open-Meteo is called on initial load when needed, when switching to a city without a fresh cache, and on manual refresh—not continuously.

## Assumptions and next steps

City coordinates are fixed to representative points in the six GTA cities. Forecasts only cover the next seven days; a showing farther out is saved without a forecast warning until weather becomes available. The schedule uses one shared workspace key instead of individual agent accounts. With more time, I would add agent sign-in, edit/reassign actions, weather-change notifications, broader address geocoding, and integration tests using a separate Supabase project. I would also validate the scoring rules with real agents.

## AI tools

I used OpenAI Codex to help build and review the app. One instruction was wrong: it suggested entering a migration file path in Supabase SQL Editor. The editor needs the SQL contents, so I corrected the setup steps. During the weather-failure demo, I also learned that blocking one full forecast URL does not block requests for every city; the DevTools rule must match `*api.open-meteo.com*`.
