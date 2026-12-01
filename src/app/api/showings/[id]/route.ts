import { NextResponse } from "next/server";
import { apiError, requireApiKey } from "@/lib/api";
import { deleteShowing } from "@/lib/supabase";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = requireApiKey(request);
  if (auth) return auth;
  const { id } = await context.params;
  if (!uuidPattern.test(id)) return NextResponse.json({ error: { code: "invalid_id", message: "Showing id must be a UUID." } }, { status: 400 });
  try {
    const deleted = await deleteShowing(id);
    return deleted
      ? NextResponse.json({ data: { id, deleted: true } })
      : NextResponse.json({ error: { code: "not_found", message: "Showing not found." } }, { status: 404 });
  } catch (error) { return apiError(error); }
}
