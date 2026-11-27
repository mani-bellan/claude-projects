"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { checkPassword, endSession, requireRole, startSession, type Role } from "@/lib/auth";
import { getSchedule, setFirstLongSunday, setNote, setOffDays, setProgress, type Status } from "@/lib/db";
import { addDays, PLAN_END, PLAN_START, todayIST, weekday } from "@/lib/schedule";

const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);

export async function login(_: string | null, form: FormData): Promise<string | null> {
  const role = form.get("role") as Role;
  if ((role !== "kid" && role !== "parent") || !checkPassword(role, String(form.get("password") ?? ""))) {
    return "Wrong password. Try again.";
  }
  await startSession(role);
  redirect("/");
}

export async function logout() {
  await endSession();
  redirect("/login");
}

// The kid marks blocks for today or earlier days; future days stay locked.
export async function markBlock(form: FormData) {
  await requireRole("kid");
  const date = form.get("date");
  const index = Number(form.get("block"));
  const raw = form.get("status");
  if (!isDate(date) || date > todayIST()) throw new Error("Only today or earlier days can be marked");
  const status: Status | null = raw === "done" || raw === "partial" ? raw : null;
  const block = (await getSchedule())
    .find((d) => d.date === date)
    ?.blocks.find((b) => b.index === index);
  if (!block) throw new Error("No such block");
  await setProgress(date, index, block.section, block.minutes, status);
  revalidatePath("/", "layout");
}

export async function saveNote(form: FormData) {
  await requireRole("kid");
  const date = form.get("date");
  if (!isDate(date) || date > todayIST()) throw new Error("Only today or earlier days can have notes");
  await setNote(date, String(form.get("note") ?? "").slice(0, 1000));
  revalidatePath("/", "layout");
}

export async function updateFirstLongSunday(form: FormData) {
  await requireRole("parent");
  const date = form.get("date");
  if (!isDate(date) || weekday(date) !== 0) throw new Error("Pick a Sunday");
  await setFirstLongSunday(date);
  revalidatePath("/", "layout");
}

export async function addOffDay(form: FormData) {
  await requireRole("parent");
  const from = form.get("from");
  const to = form.get("to") || from;
  if (!isDate(from) || !isDate(to) || to < from || from < PLAN_START || to > PLAN_END) throw new Error("Pick dates inside the plan");
  const reason = String(form.get("reason") ?? "").trim().slice(0, 80) || "Day off";
  const dates: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) dates.push(d);
  await setOffDays(dates, reason);
  revalidatePath("/", "layout");
}

export async function removeOffDay(form: FormData) {
  await requireRole("parent");
  const date = form.get("date");
  if (!isDate(date)) throw new Error("Bad date");
  await setOffDays([date], null);
  revalidatePath("/", "layout");
}
