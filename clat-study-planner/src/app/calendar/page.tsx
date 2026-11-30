import Link from "next/link";
import { requireSession } from "@/lib/auth";
import { allProgress, getSchedule } from "@/lib/db";
import { dayFraction, doneByDate } from "@/lib/stats";
import { formatDate, formatMinutes, todayIST, weekday, type DayPlan } from "@/lib/schedule";

export const metadata = { title: "Calendar · CLAT 2028 Planner" };

function cellStyle(day: DayPlan, fraction: number | null, today: string) {
  if (day.totalMinutes === 0) return "bg-slate-200 text-slate-500";
  if (day.date > today) return "bg-white text-slate-700 ring-1 ring-inset ring-slate-200";
  if (fraction === 1) return "bg-emerald-500 text-white";
  if (fraction && fraction > 0) return "bg-amber-300 text-amber-950";
  if (day.date === today) return "bg-white text-slate-700 ring-1 ring-inset ring-slate-300";
  return "bg-rose-200 text-rose-900";
}

export default async function CalendarPage() {
  const { student } = await requireSession();
  const today = todayIST();
  const [schedule, progress] = await Promise.all([getSchedule(student.id), allProgress(student.id)]);
  const done = doneByDate(progress);

  const months: { key: string; days: DayPlan[] }[] = [];
  for (const d of schedule) {
    const key = d.date.slice(0, 7);
    if (months.at(-1)?.key !== key) months.push({ key, days: [] });
    months.at(-1)!.days.push(d);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl font-semibold text-navy">Calendar</h1>
        <div className="flex flex-wrap gap-3 text-xs text-slate-600">
          {[
            ["bg-emerald-500", "All done"],
            ["bg-amber-300", "Partly done"],
            ["bg-rose-200", "Missed"],
            ["bg-white ring-1 ring-slate-200", "Upcoming"],
            ["bg-slate-200", "Rest / class day"],
          ].map(([c, l]) => (
            <span key={l} className="flex items-center gap-1.5">
              <span className={`inline-block h-3 w-3 rounded ${c}`} />
              {l}
            </span>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {months.map((m) => {
          const lead = (weekday(m.days[0].date) + 6) % 7;
          return (
            <section key={m.key} className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
              <h2 className="mb-2 text-sm font-semibold text-navy">{formatDate(m.days[0].date, { month: "long", year: "numeric" })}</h2>
              <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-slate-400">
                {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
                  <div key={i}>{d}</div>
                ))}
                {Array.from({ length: lead }, (_, i) => (
                  <div key={`b${i}`} />
                ))}
                {m.days.map((d) => {
                  const f = dayFraction(d, done);
                  return (
                    <Link
                      key={d.date}
                      href={`/?date=${d.date}`}
                      title={`${formatDate(d.date)} · ${d.label}${d.totalMinutes ? ` · ${formatMinutes(d.totalMinutes)}` : ""}`}
                      className={`flex aspect-square items-center justify-center rounded-md text-xs font-medium hover:opacity-80 ${cellStyle(d, f, today)} ${
                        d.date === today ? "outline-2 outline-offset-1 outline-navy" : ""
                      }`}
                    >
                      {Number(d.date.slice(8))}
                    </Link>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
