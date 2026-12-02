# OpenDoor video demo: simple speaking script

Follow the **Open this** note, then say the words in the quote. Anything in square brackets is a reminder for you. Do not read the square brackets aloud. The weather changes, so read the values currently shown in the app.

## Before you record

1. In VS Code, open the project folder `showing-planner` and start the app in the terminal with `npm run dev`.
2. Open the local address printed by the terminal. In your current setup this is `http://localhost:3001`.
3. Make sure the home page shows the green **Team schedule connected** label. Do not show `.env.local`, your API key, or your Supabase service key in the video.
4. Have a sample address ready that is safe to show in a public video. Pick a future date within the next seven days so a forecast can appear for it.
5. Before recording, check that **Refresh forecast** works. To show the failure case later, block all Open-Meteo requests with the pattern `*api.open-meteo.com*`, not just one forecast URL.

## 1. Introduce yourself

**Open this:** The app home page in your browser.

**Say:**

> Hi, my name is **[your name]**. I am **[say one short line about your studies or experience]**. I built OpenDoor, a weather planner that helps real estate agents choose a good time for a showing in the Greater Toronto Area.

## 2. Use the app like a realtor

**Open this:** The app home page. Keep the city picker and week forecast visible.

**Do this:** Pick Brampton, Mississauga, Toronto, Vaughan, Oakville, or Milton. Point to the seven forecast cards. Select one day and show the ranked time slots below it.

**Say:**

> I am an agent planning a property showing. I choose **[city shown on screen]**. Here I can see the weather for the next seven days, including the high and low temperature and chance of rain. All times are Toronto time.
>
> I select **[day shown on screen]**. The app ranks four showing times, from 10 in the morning to 6 in the evening. The best time shown is **[read the top time]**. The reason is **[read the reason shown under that time]**. This helps me choose a time without guessing from a weather app.

**Do this:** Click **Plan** beside a future time. Fill in the property address, date, time, and agent name. Click **Save showing**. Show the saved item in the team calendar.

**Say:**

> I will save a showing at **[read the address]** on **[read the date]** at **[read the time]**. The agent is **[read the agent name]**. I can now see this plan in the team calendar, so the team can see it too.

## 3. Show what happens when weather is unavailable

**Open this:** Keep the app open in the browser, with the week forecast visible. Open Edge DevTools with **F12**, then open the **Network** tab.


**Do this:** In DevTools, open **More tools → Network request blocking**. Add the pattern `*api.open-meteo.com*` and turn on its checkbox. This blocks all Open-Meteo requests. A rule for one forecast URL only blocks that one city/request.

**Say:**

> Now I am blocking the weather service to show what happens if it is unavailable. I have blocked all Open-Meteo requests in the browser.

**Do this:** Return to the app and click **Refresh forecast**. The forecast should disappear and an unavailable message with **Try again** should appear.

**Say:**

> The app could not get fresh weather, so it tells me that the forecast is unavailable and gives me a Try again button. It does not pretend that an old forecast is new.

**Do this:** In Network request blocking, turn off or remove the `*api.open-meteo.com*` rule. Return to the app and click **Try again**.

**Say:**

> I have allowed the weather request again. I click Try again, and the forecast loads when the service responds.

## 4. Explain how the app works

**Open this:** In VS Code, open `src/lib/showings.ts` first, then `src/app/page.tsx`.

**Say:**

> This file has the GTA cities and their map coordinates. The app sends the selected city’s coordinates to Open-Meteo and asks for the weather. Open-Meteo does not need an API key. The app shows that weather on this page and uses it to rank the showing times.
>
> The app keeps each city’s forecast in memory and in this browser tab for up to one hour. This avoids asking for the same forecast again and again. The Refresh forecast button asks for live weather again.

**Open this:** In VS Code, open `src/app/api/showings/route.ts`, then `src/lib/supabase.ts`, then `supabase/migrations/002_saved_showings.sql`.

**Say:**

> Weather forecasts go from Open-Meteo to the browser. Saved showings take a different path: the browser sends the address, date, time, city, and agent name to our API. The API checks the workspace key and saves the showing in Supabase. When I open the team calendar, the app reads saved showings from Supabase and displays them here.
>
> The private Supabase key stays on the server. It is not sent to the browser. The migration file creates the database table for saved showings.

## 5. Explain how the app picks a good time

**Open this:** Keep `src/lib/showings.ts` open at the recommendation scoring code. If helpful, switch back to the app to point at the ranked slots.

**Say:**

> I use a score from zero to one hundred. A dry day, light wind, and comfortable temperature get a better score. Rain, heavy wind, very cold or hot weather, snow, and storms lower the score. The app checks the weather in each two-hour time slot and sorts the slots from best to worst.
>
> A score below 55 is a weather watch. When I save a showing, the app remembers its score. Later, if the score was at least 55 when I booked it and drops below 55, the team calendar flags it as Forecast turned bad. The score is only a planning guide. It cannot promise what the weather or visitor turnout will be.

## 6. Talk about using AI

**Open this:** Keep the code visible, or show the README. There is no need to open an AI account or show a chat.

**Say:**

> I used Codex as an AI coding helper to build and review parts of this project. One thing it got wrong was telling me to paste a migration file name into Supabase’s SQL Editor. The SQL Editor needs the SQL text inside the file, so I corrected that step. I also checked the generated code and fixed it to work with the Next.js version in this project.

## 7. Say what you would improve next

**Open this:** Return to the app home page, or keep the saved team calendar visible.

**Say:**

> With more time, I would add separate sign-in accounts for each agent, notifications when a forecast gets worse, and options to edit or reassign a showing. I would also ask real agents for feedback and adjust the weather scoring based on what they find useful.
>
> That is OpenDoor. Thank you for watching.
