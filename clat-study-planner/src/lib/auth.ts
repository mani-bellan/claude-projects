import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export type Role = "kid" | "parent";
const COOKIE = "planner_session";

function secretFor(name: "KID_PASSWORD" | "PARENT_PASSWORD" | "SESSION_SECRET"): string {
  const value = process.env[name];
  if (value) return value;
  if (process.env.NODE_ENV === "production") throw new Error(`${name} is not set`);
  return { KID_PASSWORD: "kid", PARENT_PASSWORD: "parent", SESSION_SECRET: "dev-secret" }[name];
}

const sign = (role: Role) => createHmac("sha256", secretFor("SESSION_SECRET")).update(role).digest("hex");

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function checkPassword(role: Role, password: string) {
  return safeEqual(password, secretFor(role === "kid" ? "KID_PASSWORD" : "PARENT_PASSWORD"));
}

export async function startSession(role: Role) {
  (await cookies()).set(COOKIE, `${role}.${sign(role)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 400,
    path: "/",
  });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

export async function currentRole(): Promise<Role | null> {
  const value = (await cookies()).get(COOKIE)?.value;
  if (!value) return null;
  const [role, sig] = value.split(".");
  if ((role === "kid" || role === "parent") && sig && safeEqual(sig, sign(role))) return role;
  return null;
}

export async function requireRole(allowed?: Role): Promise<Role> {
  const role = await currentRole();
  if (!role) redirect("/login");
  if (allowed && role !== allowed) throw new Error("Not allowed");
  return role;
}
