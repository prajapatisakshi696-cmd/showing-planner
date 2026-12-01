import { NextResponse } from "next/server";
import { apiError, jsonBody, requireApiKey } from "@/lib/api";
import { createShowing, listShowings } from "@/lib/supabase";
import { isCityId, isTimeSlotId, timeSlots, torontoToday } from "@/lib/showings";

export async function GET(request: Request) {
  const auth = requireApiKey(request);
  if (auth) return auth;
  try {
    const showings = await listShowings(torontoToday());
    return NextResponse.json({ data: showings });
  } catch (error) { return apiError(error); }
}

export async function POST(request: Request) {
  const auth = requireApiKey(request);
  if (auth) return auth;
  const body = await jsonBody(request);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: { code: "validation_error", message: "Request body must be a JSON object." } }, { status: 400 });
  }
  const value = body as Record<string, unknown>;
  const errors: Record<string, string> = {};
  const property_address = typeof value.property_address === "string" ? value.property_address.trim() : "";
  const agent_name = typeof value.agent_name === "string" ? value.agent_name.trim() : "";
  const showing_date = typeof value.showing_date === "string" ? value.showing_date : "";
  if (!property_address || property_address.length > 250) errors.property_address = "Enter a property address (up to 250 characters).";
  if (!agent_name || agent_name.length > 100) errors.agent_name = "Enter an agent name (up to 100 characters).";
  if (!isCityId(value.city)) errors.city = "Choose a supported GTA city.";
  const parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(showing_date) ? Date.parse(`${showing_date}T00:00:00Z`) : Number.NaN;
  if (!Number.isFinite(parsedDate) || new Date(parsedDate).toISOString().slice(0, 10) !== showing_date) {
    errors.showing_date = "Choose a valid showing date.";
  } else {
    const today = torontoToday();
    const latest = new Date(`${today}T00:00:00Z`);
    latest.setUTCDate(latest.getUTCDate() + 90);
    if (showing_date < today || showing_date > latest.toISOString().slice(0, 10)) errors.showing_date = "Showings can be scheduled from today through the next 90 days.";
  }
  if (!isTimeSlotId(value.time_slot)) errors.time_slot = "Choose a daytime time slot.";
  if (isTimeSlotId(value.time_slot) && showing_date === torontoToday()) {
    const hour = Number(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", hour: "2-digit", hourCycle: "h23" }).format(new Date()));
    const slot = timeSlots.find((item) => item.id === value.time_slot)!;
    if (slot.startHour <= hour) errors.time_slot = "Choose a time slot that has not started yet in Toronto.";
  }
  const score = value.forecast_score_at_booking == null ? null : Number(value.forecast_score_at_booking);
  if (score !== null && (!Number.isInteger(score) || score < 0 || score > 100)) errors.forecast_score_at_booking = "Forecast score must be from 0 to 100.";
  const summary = value.forecast_summary_at_booking == null ? null : String(value.forecast_summary_at_booking).trim().slice(0, 180);
  if (Object.keys(errors).length) {
    return NextResponse.json({ error: { code: "validation_error", message: "Please correct the supplied fields.", fields: errors } }, { status: 400 });
  }
  try {
    const showing = await createShowing({
      property_address, agent_name, showing_date, city: value.city as Parameters<typeof createShowing>[0]["city"],
      time_slot: value.time_slot as Parameters<typeof createShowing>[0]["time_slot"],
      forecast_score_at_booking: score, forecast_summary_at_booking: summary,
    });
    return NextResponse.json({ data: showing }, { status: 201 });
  } catch (error) { return apiError(error); }
}
