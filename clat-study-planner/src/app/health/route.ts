import { ping } from "@/lib/db";

export const dynamic = "force-dynamic";

// Setup check: which settings are present and whether the database answers.
// Reports only presence and error codes, never values.
export async function GET() {
  const env = Object.fromEntries(
    ["DATABASE_URL", "KID_PASSWORD", "PARENT_PASSWORD", "SESSION_SECRET"].map((name) => [name, Boolean(process.env[name])]),
  );
  let database: string;
  try {
    await ping();
    database = "ok";
  } catch (error) {
    const e = error as { code?: string; message?: string };
    // Strip quoted parts (user names, hosts) from the message.
    database = `error ${e.code ?? ""}: ${(e.message ?? "").replace(/"[^"]*"/g, '"…"').slice(0, 160)}`;
  }
  const ok = database === "ok" && Object.values(env).every(Boolean);
  return Response.json({ ok, env, database }, { status: ok ? 200 : 500 });
}
