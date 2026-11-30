import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

const hasSupabaseConfig = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
);

function createGuestQueryBuilder() {
  const result = { data: null, error: null };
  const builder: Record<string, unknown> = {
    then: (onFulfilled?: (val: typeof result) => unknown, onRejected?: (err: unknown) => unknown) =>
      Promise.resolve(result).then(onFulfilled, onRejected),
  };
  const chainMethods = [
    "select",
    "insert",
    "update",
    "upsert",
    "delete",
    "eq",
    "neq",
    "gt",
    "gte",
    "lt",
    "lte",
    "in",
    "order",
    "limit",
    "single",
    "maybeSingle",
  ];
  for (const method of chainMethods) {
    builder[method] = () => builder;
  }
  return builder;
}

function createGuestSupabaseClient() {
  return {
    auth: {
      getSession: async () => ({ data: { session: null }, error: null }),
      getUser: async () => ({ data: { user: null }, error: null }),
    },
    from: () => createGuestQueryBuilder(),
    rpc: async () => ({ data: null, error: null }),
  } as any;
}

export async function createClient() {
  const cookieStore = await cookies();

  if (!hasSupabaseConfig) {
    return createGuestSupabaseClient();
  }

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        },
      },
    },
  );
}
