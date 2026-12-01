import type { Lead, LeadInput, LeadStatus, LeadSource } from "./leads";
import type { CityId, Showing, TimeSlotId } from "./showings";

const baseUrl = process.env.SUPABASE_URL?.replace(/\/$/, "");
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

export class StoreError extends Error {
  constructor(message: string, public status = 500) { super(message); }
}

function config() {
  if (!baseUrl || !serviceKey) throw new StoreError("Database is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.", 503);
  return { baseUrl, serviceKey };
}

async function request<T>(path: string, init: RequestInit = {}): Promise<{ data: T; count: number | null; status: number }> {
  const { baseUrl: url, serviceKey: key } = config();
  let response: Response;
  try {
    response = await fetch(`${url}/rest/v1/${path}`, {
      ...init,
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        Prefer: "return=representation",
        ...init.headers,
      },
      cache: "no-store",
    });
  } catch {
    throw new StoreError("Could not reach the database.", 503);
  }
  const raw = await response.text();
  let body: unknown = null;
  try { body = raw ? JSON.parse(raw) : null; } catch { body = raw; }
  const error = body as { code?: string; message?: string; details?: string } | null;
  if (!response.ok) {
    if (error?.code === "23505") throw new StoreError("A lead with this phone number already exists.", 409);
    if (error?.code === "P0001") throw new StoreError(error.message || "Lead update is not allowed.", 422);
    if (path.startsWith("showings") && (response.status === 404 || error?.code === "PGRST205")) {
      throw new StoreError("The saved-showings table was not found. Run supabase/migrations/002_saved_showings.sql in the Supabase project configured by SUPABASE_URL.", 503);
    }
    throw new StoreError("Database request failed.", response.status >= 500 ? 503 : response.status);
  }
  const range = response.headers.get("content-range");
  const count = range && range.includes("/") && range.split("/")[1] !== "*" ? Number(range.split("/")[1]) : null;
  return { data: body as T, count, status: response.status };
}

export async function createLead(input: LeadInput): Promise<Lead> {
  const result = await request<Lead[]>("leads", { method: "POST", body: JSON.stringify(input) });
  return result.data[0];
}

export async function getLead(id: string): Promise<Lead | null> {
  const result = await request<Lead[]>(`leads?id=eq.${encodeURIComponent(id)}&select=*`);
  return result.data[0] ?? null;
}

export async function listLeads(options: {
  status?: LeadStatus; source?: LeadSource; page: number; perPage: number;
}): Promise<{ data: Lead[]; total: number; page: number; per_page: number; total_pages: number }> {
  const filters = ["select=*"];
  if (options.status) filters.push(`status=eq.${options.status}`);
  if (options.source) filters.push(`source=eq.${options.source}`);
  filters.push("order=created_at.desc,id.desc");
  const from = (options.page - 1) * options.perPage;
  const { data, count } = await request<Lead[]>(`leads?${filters.join("&")}`, {
    headers: { Prefer: "count=exact,return=representation", Range: `${from}-${from + options.perPage - 1}`, "Range-Unit": "items" },
  });
  const total = count ?? data.length;
  return { data, total, page: options.page, per_page: options.perPage, total_pages: Math.ceil(total / options.perPage) };
}

export async function patchLead(id: string, status: LeadStatus | null, note: string | null): Promise<Lead | null> {
  try {
    const result = await request<Lead[]>("rpc/patch_lead", {
      method: "POST",
      body: JSON.stringify({ target_id: id, next_status: status, note_text: note }),
    });
    return Array.isArray(result.data) ? result.data[0] ?? null : result.data as unknown as Lead;
  } catch (error) {
    if (error instanceof StoreError && error.status === 404) return null;
    throw error;
  }
}

export async function listShowings(today: string): Promise<Showing[]> {
  const result = await request<Showing[]>(`showings?select=*&showing_date=gte.${today}&order=showing_date.asc,created_at.asc`);
  return result.data;
}

export async function createShowing(input: {
  property_address: string;
  city: CityId;
  showing_date: string;
  time_slot: TimeSlotId;
  agent_name: string;
  forecast_score_at_booking: number | null;
  forecast_summary_at_booking: string | null;
}): Promise<Showing> {
  const result = await request<Showing[]>("showings", { method: "POST", body: JSON.stringify(input) });
  return result.data[0];
}

export async function deleteShowing(id: string): Promise<boolean> {
  const result = await request<Showing[]>(`showings?id=eq.${encodeURIComponent(id)}`, { method: "DELETE" });
  return result.data.length > 0;
}
