import { NextResponse } from "next/server";
import { apiError, jsonBody, requireApiKey } from "@/lib/api";
import { createLead, listLeads } from "@/lib/supabase";
import { isLeadStatus, leadSources, validateLeadInput } from "@/lib/leads";
import type { LeadSource } from "@/lib/leads";

export async function POST(request: Request) {
  const auth = requireApiKey(request);
  if (auth) return auth;
  const validated = validateLeadInput(await jsonBody(request));
  if (!validated.data) return NextResponse.json({ error: { code: "validation_error", message: "Please correct the supplied fields.", fields: validated.errors } }, { status: 400 });
  try {
    const lead = await createLead(validated.data);
    return NextResponse.json({ data: lead }, { status: 201 });
  } catch (error) { return apiError(error); }
}

export async function GET(request: Request) {
  const auth = requireApiKey(request);
  if (auth) return auth;
  const params = new URL(request.url).searchParams;
  const status = params.get("status");
  const source = params.get("source");
  const rawPage = params.get("page") ?? "1";
  const rawPerPage = params.get("per_page") ?? "20";
  const page = Number(rawPage), perPage = Number(rawPerPage);
  const fields: Record<string, string> = {};
  if (status && !isLeadStatus(status)) fields.status = "Use new, contacted, qualified, closed_won, or closed_lost.";
  if (source && !leadSources.includes(source as LeadSource)) fields.source = `Use one of: ${leadSources.join(", ")}.`;
  if (!Number.isInteger(page) || page < 1) fields.page = "Page must be a positive integer.";
  if (!Number.isInteger(perPage) || perPage < 1 || perPage > 100) fields.per_page = "Per page must be between 1 and 100.";
  if (Object.keys(fields).length) return NextResponse.json({ error: { code: "validation_error", message: "Invalid list parameters.", fields } }, { status: 400 });
  try {
    return NextResponse.json({ data: await listLeads({ status: status as never, source: source as LeadSource | undefined, page, perPage }) });
  } catch (error) { return apiError(error); }
}
