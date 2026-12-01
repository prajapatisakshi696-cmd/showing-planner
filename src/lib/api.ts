import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { StoreError } from "./supabase";

export function requireApiKey(request: Request): NextResponse | null {
  const expected = process.env.LEADS_API_KEY;
  if (!expected) return NextResponse.json({ error: { code: "service_unavailable", message: "API key authentication is not configured." } }, { status: 503 });
  const supplied = request.headers.get("x-api-key") ?? "";
  const actualBytes = Buffer.from(supplied);
  const expectedBytes = Buffer.from(expected);
  const valid = actualBytes.length === expectedBytes.length && timingSafeEqual(actualBytes, expectedBytes);
  if (!valid) return NextResponse.json({ error: { code: "unauthorized", message: "A valid x-api-key header is required." } }, { status: 401 });
  return null;
}

export function apiError(error: unknown): NextResponse {
  if (error instanceof StoreError) {
    const code = error.status === 409 ? "duplicate_lead" : error.status === 422 ? "invalid_transition" : error.status === 503 ? "service_unavailable" : "request_failed";
    return NextResponse.json({ error: { code, message: error.message } }, { status: error.status });
  }
  console.error("Unhandled API error:", error instanceof Error ? error.message : "Unknown error");
  return NextResponse.json({ error: { code: "internal_error", message: "An unexpected error occurred." } }, { status: 500 });
}

export async function jsonBody(request: Request): Promise<unknown | null> {
  try { return await request.json(); } catch { return null; }
}
