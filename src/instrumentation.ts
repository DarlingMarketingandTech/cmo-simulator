export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  const hasSupabaseConfig = !!process.env.NEXT_PUBLIC_SUPABASE_URL && !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const isBuildPhase = process.env.NEXT_PHASE === "phase-production-build";
  const isPreviewLike = !hasSupabaseConfig;

  if (isBuildPhase || process.env.NODE_ENV === "test" || isPreviewLike) return;

  const { assertProductionRuntimeEnv } = await import("@/lib/env");
  assertProductionRuntimeEnv();
}
