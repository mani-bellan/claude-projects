import { createHmac, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { getStudent, type Student } from "./db";

const scrypt = promisify(scryptCb) as (password: string, salt: string, keylen: number) => Promise<Buffer>;

export type Role = "kid" | "parent";
export interface Session {
  student: Student;
  role: Role;
}

const COOKIE = "planner_session";

function sessionSecret() {
  const value = process.env.SESSION_SECRET;
  if (value) return value;
  if (process.env.NODE_ENV === "production") throw new Error("SESSION_SECRET is not set");
  return "dev-secret";
}

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${(await scrypt(password, salt, 32)).toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string | null) {
  if (!stored) return false;
  const [salt, hash] = stored.split(":");
  return safeEqual((await scrypt(password, salt, 32)).toString("hex"), hash);
}

// Invite codes avoid look-alike characters (0/O, 1/I/L).
export function newInviteCode() {
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  return Array.from(randomBytes(8), (b) => alphabet[b % alphabet.length]).join("");
}

// Cookie: "<studentId>.<role>.<sessionVersion>.<hmac>". Bumping a student's
// session_version (password change, account disabled) signs out every device.
const sign = (payload: string) => createHmac("sha256", sessionSecret()).update(payload).digest("hex");

export async function startSession(student: Pick<Student, "id" | "session_version">, role: Role) {
  const payload = `${student.id}.${role}.${student.session_version}`;
  (await cookies()).set(COOKIE, `${payload}.${sign(payload)}`, {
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

export async function currentSession(): Promise<Session | null> {
  const value = (await cookies()).get(COOKIE)?.value;
  if (!value) return null;
  const parts = value.split(".");
  if (parts.length !== 4) return null;
  const [id, role, version, sig] = parts;
  if (!/^\d+$/.test(id) || (role !== "kid" && role !== "parent") || !safeEqual(sig, sign(`${id}.${role}.${version}`))) return null;
  const student = await getStudent(id);
  if (!student || student.disabled || String(student.session_version) !== version) return null;
  return { student, role };
}

export async function requireSession(allowed?: Role): Promise<Session> {
  const session = await currentSession();
  if (!session) redirect("/login");
  if (allowed && session.role !== allowed) throw new Error("Not allowed");
  return session;
}

export async function requireAdmin(): Promise<Session> {
  const session = await requireSession("kid");
  if (!session.student.is_admin) throw new Error("Not allowed");
  return session;
}

export async function clientIp() {
  const h = await headers();
  return h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
}
