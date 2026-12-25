import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";
import { gate } from "./app-gate";

function attachRequestId(request: NextRequest, response: NextResponse) {
  const existing = request.headers.get("x-request-id")?.trim();
  const id =
    existing && existing.length > 0 && existing.length < 200
      ? existing
      : crypto.randomUUID();
  response.headers.set("x-request-id", id);
}

// Only refresh the Supabase session where needed. Doing it on every page would call
// getUser() for pages like `/` too, which blocks the UI on a slow or unreachable
// Supabase host during local dev.
const SESSION_PATHS = /^\/api\/(simulations|profile|simulation-events)(\/|$)/;

// Runs on every request, files included, so the lock in app-gate.ts covers the whole app.
export async function middleware(request: NextRequest) {
  if (process.env.NODE_ENV !== "development") {
    const locked = await gate(request);
    if (locked) return locked;
  }
  if (!SESSION_PATHS.test(request.nextUrl.pathname)) return NextResponse.next();
  const { response } = await updateSession(request);
  attachRequestId(request, response);
  return response;
}
