import { NextResponse } from "next/server";
import { apiError, jsonBody, requireApiKey } from "@/lib/api";
import { isLeadStatus } from "@/lib/leads";
import { getLead, patchLead } from "@/lib/supabase";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = requireApiKey(request);
  if (auth) return auth;
  const { id } = await context.params;
  if (!uuidPattern.test(id)) return NextResponse.json({ error: { code: "invalid_id", message: "Lead id must be a UUID." } }, { status: 400 });
  try {
    const lead = await getLead(id);
    return lead ? NextResponse.json({ data: lead }) : NextResponse.json({ error: { code: "not_found", message: "Lead not found." } }, { status: 404 });
  } catch (error) { return apiError(error); }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = requireApiKey(request);
  if (auth) return auth;
  const { id } = await context.params;
  if (!uuidPattern.test(id)) return NextResponse.json({ error: { code: "invalid_id", message: "Lead id must be a UUID." } }, { status: 400 });
  const body = await jsonBody(request);
  if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ error: { code: "validation_error", message: "Request body must be a JSON object." } }, { status: 400 });
  const input = body as Record<string, unknown>;
  const fields: Record<string, string> = {};
  const hasStatus = Object.hasOwn(input, "status");
  const hasNote = Object.hasOwn(input, "note");
  if (!hasStatus && !hasNote) fields.body = "Provide status and/or note.";
  if (hasStatus && !isLeadStatus(input.status)) fields.status = "Status must be new, contacted, qualified, closed_won, or closed_lost.";
  let note: string | null = null;
  if (hasNote) {
    if (typeof input.note !== "string" || !input.note.trim() || input.note.trim().length > 2000) fields.note = "Note must contain 1 to 2,000 characters.";
    else note = input.note.trim();
  }
  if (Object.keys(fields).length) return NextResponse.json({ error: { code: "validation_error", message: "Please correct the supplied fields.", fields } }, { status: 400 });
  try {
    const lead = await patchLead(id, hasStatus ? input.status as Parameters<typeof patchLead>[1] : null, note);
    return lead ? NextResponse.json({ data: lead }) : NextResponse.json({ error: { code: "not_found", message: "Lead not found." } }, { status: 404 });
  } catch (error) { return apiError(error); }
}
