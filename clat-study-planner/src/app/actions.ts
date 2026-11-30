"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  clientIp,
  endSession,
  hashPassword,
  newInviteCode,
  requireAdmin,
  requireSession,
  startSession,
  verifyPassword,
  type Role,
} from "@/lib/auth";
import {
  createStudent,
  getSchedule,
  getStudent,
  recordAttempt,
  setNote,
  setOffDays,
  setProgress,
  setTimetableFrom,
  setWeekAStart,
  studentByInvite,
  studentByUsername,
  studentCount,
  updateStudent,
  type Status,
} from "@/lib/db";
import { addDays, DAY_TYPES, DEFAULT_PATTERN, mondayOf, PLAN_END, PLAN_START, todayIST, weekday, type DayType } from "@/lib/schedule";

const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
const text = (form: FormData, name: string) => String(form.get(name) ?? "").trim();
const USERNAME = /^[a-z0-9_]{3,20}$/;
const MAX_ATTEMPTS = 20; // per IP per 15 minutes, for sign-in and sign-up together

function passwordProblem(password: string) {
  return password.length < 6 ? "Passwords need at least 6 characters." : null;
}

// ---------- Sign in, sign up, sign out ----------

export async function login(_: string | null, form: FormData): Promise<string | null> {
  if ((await recordAttempt(await clientIp())) > MAX_ATTEMPTS) return "Too many attempts. Wait 15 minutes and try again.";
  const role = form.get("role") as Role;
  const student = await studentByUsername(text(form, "username"));
  const password = String(form.get("password") ?? "");
  const hash = role === "parent" ? student?.parent_password_hash : student?.password_hash;
  if ((role !== "kid" && role !== "parent") || !student || student.disabled || !(await verifyPassword(password, hash ?? null))) {
    return "Wrong username or password.";
  }
  await startSession(student, role);
  redirect("/");
}

export async function signup(_: string | null, form: FormData): Promise<string | null> {
  if ((await recordAttempt(await clientIp())) > MAX_ATTEMPTS) return "Too many attempts. Wait 15 minutes and try again.";
  const username = text(form, "username").toLowerCase();
  const displayName = text(form, "displayName").slice(0, 30);
  const password = String(form.get("password") ?? "");
  const parentPassword = String(form.get("parentPassword") ?? "");
  const code = text(form, "invite");

  if (!USERNAME.test(username)) return "Usernames are 3–20 lowercase letters, numbers or _.";
  if (!displayName) return "Enter a display name.";
  const problem = passwordProblem(password) ?? (parentPassword ? passwordProblem(parentPassword) : null);
  if (problem) return problem;
  if (parentPassword && parentPassword === password) return "The parent password must differ from the student password.";

  // The very first account is created with the original family's student password
  // (KID_PASSWORD) as its invite code, becomes the admin, keeps the original timetable
  // and takes over the progress recorded before accounts existed.
  const first = (await studentCount()) === 0;
  let invitedBy: string | null = null;
  if (first) {
    const original = process.env.KID_PASSWORD;
    if (!original || code !== original) return "That invite code isn't valid.";
  } else {
    const inviter = await studentByInvite(code);
    if (!inviter) return "That invite code isn't valid. Ask a friend who uses the planner for theirs.";
    invitedBy = inviter.id;
  }

  const id = await createStudent(
    {
      username,
      displayName,
      passwordHash: await hashPassword(password),
      parentPasswordHash: parentPassword ? await hashPassword(parentPassword) : null,
      inviteCode: newInviteCode(),
      invitedBy,
      isAdmin: first,
      fixedTimetable: first,
    },
    { claimLegacy: first, pattern: DEFAULT_PATTERN },
  );
  if (!id) return "That username is taken. Pick another.";
  const student = (await getStudent(id))!;
  await startSession(student, "kid");
  redirect(first ? "/" : "/settings?welcome=1");
}

export async function logout() {
  await endSession();
  redirect("/login");
}

// ---------- Daily tracking (student only) ----------

export async function markBlock(form: FormData) {
  const { student } = await requireSession("kid");
  const date = form.get("date");
  const index = Number(form.get("block"));
  const raw = form.get("status");
  if (!isDate(date) || date > todayIST()) throw new Error("Only today or earlier days can be marked");
  const status: Status | null = raw === "done" || raw === "partial" ? raw : null;
  const block = (await getSchedule(student.id)).find((d) => d.date === date)?.blocks.find((b) => b.index === index);
  if (!block) throw new Error("No such block");
  await setProgress(student.id, date, index, block.section, block.minutes, status);
  revalidatePath("/", "layout");
}

export async function saveNote(form: FormData) {
  const { student } = await requireSession("kid");
  const date = form.get("date");
  if (!isDate(date) || date > todayIST()) throw new Error("Only today or earlier days can have notes");
  await setNote(student.id, date, String(form.get("note") ?? "").slice(0, 1000));
  revalidatePath("/", "layout");
}

// ---------- Timetable and days off (student or their parent) ----------

export async function saveTimetable(form: FormData) {
  const { student } = await requireSession();
  if (student.fixed_timetable) throw new Error("This account uses the fixed timetable");
  const read = (week: "a" | "b") =>
    Array.from({ length: 7 }, (_, d) => {
      const v = String(form.get(`${week}${d}`));
      if (!(v in DAY_TYPES)) throw new Error("Bad day type");
      return v as DayType;
    });
  const weekA = read("a");
  const alternate = form.get("alternate") === "on";
  const weekB = alternate ? read("b") : weekA;
  // Applies from tomorrow so today's plan and anything already ticked stay as they are.
  const from = addDays(todayIST(), 1) < PLAN_START ? PLAN_START : addDays(todayIST(), 1);
  if (from > PLAN_END) throw new Error("The plan has ended");
  // Week A is the current week unless the student says the alternate pattern is this week.
  const thisWeek = mondayOf(todayIST() < PLAN_START ? PLAN_START : todayIST());
  const weekAStart = alternate && form.get("currentWeek") === "b" ? addDays(thisWeek, 7) : thisWeek;
  await setTimetableFrom(student.id, from, { weekA, weekB, weekAStart });
  revalidatePath("/", "layout");
  redirect("/settings?saved=1");
}

export async function updateLongSunday(form: FormData) {
  const { student } = await requireSession();
  if (!student.fixed_timetable) throw new Error("Use the timetable editor");
  const date = form.get("date");
  if (!isDate(date) || weekday(date) !== 0) throw new Error("Pick a Sunday");
  await setWeekAStart(student.id, mondayOf(date));
  revalidatePath("/", "layout");
}

export async function addOffDay(form: FormData) {
  const { student } = await requireSession();
  const from = form.get("from");
  const to = form.get("to") || from;
  if (!isDate(from) || !isDate(to) || to < from || from < PLAN_START || to > PLAN_END) throw new Error("Pick dates inside the plan");
  const reason = text(form, "reason").slice(0, 80) || "Day off";
  const dates: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) dates.push(d);
  await setOffDays(student.id, dates, reason);
  revalidatePath("/", "layout");
}

export async function removeOffDay(form: FormData) {
  const { student } = await requireSession();
  const date = form.get("date");
  if (!isDate(date)) throw new Error("Bad date");
  await setOffDays(student.id, [date], null);
  revalidatePath("/", "layout");
}

// ---------- Account settings ----------

export async function updateAccount(_: string | null, form: FormData): Promise<string | null> {
  const { student, role } = await requireSession();
  const current = String(form.get("currentPassword") ?? "");
  const ok = await verifyPassword(current, role === "parent" ? student.parent_password_hash : student.password_hash);
  if (!ok) return "Your current password is wrong.";

  const fields: Parameters<typeof updateStudent>[1] = {};
  let signOut = false;
  if (role === "kid") {
    const name = text(form, "displayName").slice(0, 30);
    if (name && name !== student.display_name) fields.display_name = name;
    fields.on_leaderboard = form.get("onLeaderboard") === "on";
  }
  const next = String(form.get("newPassword") ?? "");
  if (next) {
    const problem = passwordProblem(next);
    if (problem) return problem;
    if (role === "kid") fields.password_hash = await hashPassword(next);
    else fields.parent_password_hash = await hashPassword(next);
    signOut = true;
  }
  if (role === "kid") {
    const parent = String(form.get("parentPassword") ?? "");
    if (parent) {
      const problem = passwordProblem(parent);
      if (problem) return problem;
      fields.parent_password_hash = await hashPassword(parent);
      signOut = true;
    }
  }
  await updateStudent(student.id, fields, { signOut });
  if (signOut) await startSession((await getStudent(student.id))!, role); // keep this device signed in
  revalidatePath("/", "layout");
  return "Saved.";
}

// ---------- Admin ----------

export async function adminResetPassword(_: string | null, form: FormData): Promise<string | null> {
  await requireAdmin();
  const target = await getStudent(String(form.get("studentId")));
  if (!target) return "Unknown student.";
  const which = form.get("which") === "parent" ? "parent" : "kid";
  const password = String(form.get("password") ?? "");
  const problem = passwordProblem(password);
  if (problem) return problem;
  const hash = await hashPassword(password);
  await updateStudent(target.id, which === "kid" ? { password_hash: hash } : { parent_password_hash: hash }, { signOut: true });
  revalidatePath("/admin");
  return `${which === "kid" ? "Student" : "Parent"} password reset for ${target.display_name}.`;
}

export async function adminSetDisabled(form: FormData) {
  const { student: admin } = await requireAdmin();
  const target = await getStudent(String(form.get("studentId")));
  if (!target || target.id === admin.id) throw new Error("Not allowed");
  await updateStudent(target.id, { disabled: form.get("disabled") === "true" }, { signOut: true });
  revalidatePath("/admin");
}
