import { requireSession } from "@/lib/auth";
import { getSettings } from "@/lib/db";
import { buildSchedule, DAY_TYPES, formatDate, formatMinutes, patternFor, PHASES, SECTIONS, todayIST, type SectionId } from "@/lib/schedule";
import Link from "next/link";

export const metadata = { title: "Plan · CLAT 2028 Planner" };

const EXAM_SECTIONS: SectionId[] = ["english", "gk", "legal", "logical", "quant"];

export default async function PlanPage() {
  const { student } = await requireSession();
  const settings = await getSettings(student.id);
  const schedule = buildSchedule(settings);

  // Weekday study time by month: show the range the ramp covers in each month.
  const months: { key: string; min: number; max: number; hours: number }[] = [];
  for (const d of schedule) {
    const key = d.date.slice(0, 7);
    let m = months.at(-1);
    if (m?.key !== key) months.push((m = { key, min: Infinity, max: 0, hours: 0 }));
    m.hours += d.totalMinutes;
    if (d.kind === "study") {
      m.min = Math.min(m.min, d.totalMinutes);
      m.max = Math.max(m.max, d.totalMinutes);
    }
  }
  const pattern = patternFor(settings.timetable, todayIST());
  const alternating = pattern.weekA.some((t, i) => t !== pattern.weekB[i]);
  const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const order = [1, 2, 3, 4, 5, 6, 0];
  const totalHours = schedule.reduce((a, d) => a + d.totalMinutes, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-navy">The plan</h1>
        <p className="mt-1 text-sm text-slate-600">
          28 Nov 2026 – 30 Nov 2027, preparing for CLAT 2028 (expected December 2027). {formatMinutes(totalHours)} of self-study in total.
        </p>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-semibold text-navy">Your weekly pattern</h2>
          <Link href="/settings" className="text-sm text-navy hover:underline">
            {student.fixed_timetable ? "Settings" : "Change it"} →
          </Link>
        </div>
        <table className="mt-3 w-full text-sm">
          <thead>
            <tr className="text-left text-xs uppercase tracking-wide text-slate-500">
              <th className="py-1">Day</th>
              <th className="py-1">{alternating ? "Week A" : "Plan"}</th>
              {alternating && <th className="py-1">Week B</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {order.map((d) => (
              <tr key={d}>
                <td className="py-1.5 font-medium">{DAYS[d]}</td>
                <td className="py-1.5">{DAY_TYPES[pattern.weekA[d]]}</td>
                {alternating && <td className="py-1.5">{DAY_TYPES[pattern.weekB[d]]}</td>}
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-3 text-xs text-slate-500">
          Study days: 1 h 30 min for the first two weeks, then 15 minutes more every 4 weeks, reaching 4 hours from 23 Aug 2027. Each starts with current
          affairs, then 2–3 sections in rotation, weighted like the exam. Light days: 1 hour of current-affairs recap and revision. Mock Preparation: 2 hours of
          timed practice of your choice.
        </p>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-navy">Phases</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {PHASES.map((p) => (
            <div key={p.id} className="rounded-lg bg-slate-50 p-3">
              <div className="font-medium text-navy">{p.name}</div>
              <div className="text-xs text-slate-500">
                {formatDate(p.from, { day: "numeric", month: "short", year: "numeric" })} – {formatDate(p.to, { day: "numeric", month: "short", year: "numeric" })}
              </div>
              <p className="mt-1 text-sm text-slate-700">{p.focus}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="font-semibold text-navy">Weekday study time by month</h2>
          <table className="mt-3 w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wide text-slate-500">
                <th className="py-1">Month</th>
                <th className="py-1">Per weekday</th>
                <th className="py-1 text-right">Month total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {months.map((m) => (
                <tr key={m.key}>
                  <td className="py-1.5">{formatDate(m.key + "-01", { month: "short", year: "numeric" })}</td>
                  <td className="py-1.5">{m.min === m.max ? formatMinutes(m.max) : `${formatMinutes(m.min)} → ${formatMinutes(m.max)}`}</td>
                  <td className="py-1.5 text-right text-slate-600">{formatMinutes(m.hours)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="font-semibold text-navy">CLAT UG sections</h2>
          <p className="text-xs text-slate-500">120 questions, 2 hours, −0.25 per wrong answer (Consortium of NLUs).</p>
          <ul className="mt-3 space-y-2 text-sm">
            {EXAM_SECTIONS.map((s) => (
              <li key={s} className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2">
                  <span className="inline-block h-3 w-3 rounded-full" style={{ background: SECTIONS[s].color }} />
                  {SECTIONS[s].name}
                </span>
                <span className="text-slate-500">{SECTIONS[s].weight}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-slate-500">
            An expert committee has proposed changing the paper (possibly from CLAT 2028). If that is confirmed, the plan&apos;s sections will need updating.
          </p>
        </section>
      </div>

    </div>
  );
}
