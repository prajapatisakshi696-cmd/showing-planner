# Video walkthrough script

This script is a speaking draft for a 5–8 minute walkthrough. Replace the bracketed introduction with details that are true for you. Use the forecast and recommendation currently shown on screen; weather changes, so the example below tells you where to read the live values rather than inventing them.

## Before recording

- Make sure both Supabase migrations have run and `public.showings` is visible in Table Editor.
- Start the app with `npm run dev` and open `http://localhost:3000`.
- Connect the team schedule using your workspace key. Never show `.env.local`, the key, or the Supabase service-role secret in the recording.
- Have one sample property address ready. Use an address that is safe to show in a public video.

## 1. Introduce yourself

> Hi, my name is **[your name]**. I’m a **[one-line description of your background, studies, or experience]**. For this project, I built a weather-aware showing planner for real estate agents in the Greater Toronto Area.

## 2. Demo it as a realtor

> I’m looking at the planner as an agent who needs to schedule a property showing. First I’ll choose **[city visible in the picker]** from the city list.

*[Choose a city. Point to the seven forecast days and the high, low, and rain chance.]*

> The forecast is shown in Toronto local time. I can select a day and compare four two-hour showing windows, from 10 in the morning through 6 in the evening. The slots are sorted from the strongest recommendation down. For **[selected day]**, the top suggestion is **[read the top-ranked time]**. The reason shown is **[read the reason on screen]**, so I can see the rain chance, temperature, and wind behind that suggestion.

*[Click Plan on a future slot. Fill in the form with a safe sample address, date, and your name. Click Save showing.]*

> I’ll save this showing at **[sample address]** for **[date and time]**, hosted by **[agent name]**. The showing now appears in the shared team calendar. The app saved the forecast score from when I booked it, so it can compare that with a later forecast.

## 3. Show it failing well

> I’ll also show what happens when the weather service can’t be reached. I’m going to block the Open-Meteo request in the browser, then reload without a cached forecast for this city.

*[Open browser DevTools → More tools → Network request blocking. Enable blocking for `*api.open-meteo.com*`. In the DevTools Console, remove only the cache for the selected city; replace `brampton` with its lowercase city ID if needed.]*

```js
sessionStorage.removeItem("showing-weather:brampton")
```

> Now I’ll reload. The planner doesn’t make up weather data. When there is no cached forecast, it tells me live weather is unavailable and gives me a Try again option.

*[Show the unavailable message. Then turn off request blocking and click Try again.]*

> Once the connection is restored, I can retry and the forecast loads again. If a forecast had already been cached, the app would show that last forecast with a stale-data notice instead of an empty error state.

## 4. Walk through the code and data flow

> The city coordinates, forecast types, time slots, weather descriptions, and scoring function are in `src/lib/showings.ts`.

*[Open `src/app/page.tsx`.]*

> The page requests hourly and daily weather from Open-Meteo for the selected city. Open-Meteo returns the requested forecast in the `America/Toronto` timezone. The page groups the hourly values into two-hour slots, computes a recommendation for each slot, and renders the forecast and saved-showing cards.

> Forecast results are cached in memory and in this browser tab’s session storage for up to one hour. Switching back to a city with a fresh cached result does not make another weather request. Manual refresh bypasses that cache. If a request fails, the app uses a cached forecast if one is available; otherwise it shows the retry message.

*[Open `src/app/api/showings/route.ts`, then `src/lib/supabase.ts`.]*

> Saving a plan sends the address, city, date, time slot, agent, and booking-time forecast snapshot to `/api/showings`. The route checks the workspace API key and validates the fields. The Supabase service-role key is only used on the server; it is not sent to the browser. The server writes the showing to the `showings` table created by `supabase/migrations/002_saved_showings.sql`.

> When the team calendar loads, the route reads upcoming rows from Supabase. The browser fetches a current forecast for each saved city and compares the saved booking score with the current score for that date and time, when it falls within the seven-day forecast window.

## 5. Explain the recommendation logic

> I wanted the recommendation to be understandable, so I used a simple score from zero to one hundred. It starts at one hundred and loses points for rain probability, expected precipitation, stronger wind, very cold or very hot temperatures, and more disruptive conditions such as snow, showers, or thunderstorms.

> In the code, the highest hourly rain probability in the slot is weighted by 0.58, the two-hour precipitation total in millimetres by 8, and wind above 20 kilometres per hour by 1.2 per kilometre per hour. The score is also reduced below 5 degrees Celsius or above 29 degrees, with extra penalties for snow and thunderstorms. The score is clamped between zero and one hundred.

> I treat anything below 55 as a weather watch. A saved showing is flagged as “Forecast turned bad” only when its booking score was at least 55 and the new score falls below 55. I chose this so a change in the forecast is clear to the agent. It’s a planning aid, not a guarantee about the weather or attendance. For a date more than seven days away, I wait for a forecast instead of pretending to know the weather that far out.

## 6. Talk about AI

> I used Codex to help build and review parts of the project. One mistake in the setup guidance was that it didn’t make clear that Supabase’s SQL Editor needs the contents of a migration file, not the local filename. I corrected the instructions to say to open the SQL file, copy its contents, and run those statements in Supabase. I also checked that the generated code matched the actual project’s Next.js version and fixed issues found during build and lint checks.

## 7. What I would do next

> With more time, I’d add individual agent sign-in instead of having the team share one workspace key. I’d also add notifications when a saved showing’s forecast drops, allow agents to edit or reassign a plan, and add integration tests against a separate Supabase test project. I’d then get feedback from agents to tune the weather weights and the 55-point warning threshold.

> That’s the showing planner. Thanks for watching.
