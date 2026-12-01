import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildForecastDays, cities, isCityId, isForecastBad, scoreShowingSlot, timeSlots } from "./showings.ts";

describe("GTA city and showing time choices", () => {
  it("provides the required six GTA markets and daytime slots through 6 PM", () => {
    assert.deepEqual(cities.map((city) => city.name), ["Brampton", "Mississauga", "Toronto", "Vaughan", "Oakville", "Milton"]);
    assert.deepEqual(timeSlots.map((slot) => slot.id), ["10-12", "12-14", "14-16", "16-18"]);
    assert.equal(isCityId("oakville"), true);
    assert.equal(isCityId("Vancouver"), false);
  });
});

describe("showing weather score", () => {
  it("ranks a dry, mild and calm slot above a rainy, windy one", () => {
    const dry = scoreShowingSlot([
      { time: "2026-06-02T10:00", temperature_2m: 18, precipitation_probability: 5, precipitation: 0, wind_speed_10m: 9, weather_code: 0 },
      { time: "2026-06-02T11:00", temperature_2m: 19, precipitation_probability: 5, precipitation: 0, wind_speed_10m: 11, weather_code: 1 },
    ]);
    const rainy = scoreShowingSlot([
      { time: "2026-06-02T10:00", temperature_2m: 8, precipitation_probability: 90, precipitation: 2, wind_speed_10m: 35, weather_code: 63 },
      { time: "2026-06-02T11:00", temperature_2m: 8, precipitation_probability: 85, precipitation: 1.5, wind_speed_10m: 32, weather_code: 63 },
    ]);
    assert.ok(dry.score > rainy.score);
    assert.match(dry.reason, /Dry.*°C.*light wind/);
    assert.ok(rainy.score < 55);
  });

  it("flags only below the documented 55 point threshold", () => {
    assert.equal(isForecastBad(54), true);
    assert.equal(isForecastBad(55), false);
  });
});

describe("weekly forecast grouping", () => {
  it("builds four local Toronto time slots from hourly forecast data", () => {
    const date = "2026-06-02";
    const times = Array.from({ length: 24 }, (_, hour) => `${date}T${String(hour).padStart(2, "0")}:00`);
    const result = buildForecastDays({
      hourly: {
        time: times,
        temperature_2m: times.map(() => 18),
        precipitation_probability: times.map(() => 10),
        precipitation: times.map(() => 0),
        wind_speed_10m: times.map(() => 9),
        weather_code: times.map(() => 1),
      },
      daily: { time: [date], temperature_2m_max: [21], temperature_2m_min: [11], weather_code: [1], precipitation_probability_max: [10], precipitation_sum: [0] },
    });
    assert.equal(result[0].slots.length, 4);
    assert.equal(result[0].slots[0].id, "10-12");
    assert.equal(result[0].high, 21);
  });
});
