import { requireRole } from "@/lib/auth";
import { getSettings } from "@/lib/db";
import { buildSchedule, formatDate, formatMinutes, PHASES, PLAN_END, PLAN_START, SECTIONS, type SectionId } from "@/lib/schedule";
import { addOffDay, removeOffDay, updateFirstLongSunday } from "../actions";

export const metadata = { title: "Plan · CLAT 2028 Planner" };

const EXAM_SECTIONS: SectionId[] = ["english", "gk", "legal", "logical", "quant"];

export default async function PlanPage() {
  const role = await requireRole();
  const settings = await getSettings();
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
  const offDays = [...settings.offDays.entries()].sort(([a], [b]) => a.localeCompare(b));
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
        <h2 className="font-semibold text-navy">Weekly pattern</h2>
        <ul className="mt-3 space-y-2 text-sm text-slate-700">
          <li>
            <strong>Monday – Friday:</strong> study days. 1 h 30 min for the first two weeks, then 15 minutes more every 4 weeks, reaching 4 hours from 23 Aug 2027.
            Every day starts with current affairs, then 2–3 sections in rotation, weighted like the exam.
          </li>
          <li>
            <strong>Saturday:</strong> 2 hours of Mock Preparation (4-hour class day): a timed section or past-paper set of your choice, then review mistakes.
          </li>
          <li>
            <strong>Sunday:</strong> alternates. On 4-hour class Sundays: rest. On 2-hour class Sundays: 1 hour (current-affairs recap and weekly revision).
          </li>
        </ul>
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

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-navy">Settings</h2>
        <div className="mt-3 grid gap-6 md:grid-cols-2">
          <div>
            <h3 className="text-sm font-medium text-slate-700">First 4-hour class Sunday</h3>
            {role === "parent" ? (
              <form action={updateFirstLongSunday} className="mt-2 flex flex-wrap gap-2">
                <select name="date" defaultValue={settings.firstLongSunday} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm">
                  <option value="2026-11-29">Sun 29 Nov 2026</option>
                  <option value="2026-12-06">Sun 6 Dec 2026</option>
                </select>
                <button className="rounded-lg bg-navy px-3 py-1.5 text-sm font-medium text-white hover:bg-navy-light">Save</button>
              </form>
            ) : (
              <p className="mt-1 text-sm text-slate-600">{formatDate(settings.firstLongSunday)}</p>
            )}
            <p className="mt-1 text-xs text-slate-500">Sundays alternate from this date: 4-hour class (rest), then 2-hour class (1 hour study).</p>
          </div>

          <div>
            <h3 className="text-sm font-medium text-slate-700">Days off (exams, holidays, travel)</h3>
            {role === "parent" && (
              <form action={addOffDay} className="mt-2 flex flex-wrap items-end gap-2 text-sm">
                <label className="flex flex-col text-xs text-slate-500">
                  From
                  <input type="date" name="from" required min={PLAN_START} max={PLAN_END} className="rounded-lg border border-slate-300 px-2 py-1 text-sm text-slate-900" />
                </label>
                <label className="flex flex-col text-xs text-slate-500">
                  To (optional)
                  <input type="date" name="to" min={PLAN_START} max={PLAN_END} className="rounded-lg border border-slate-300 px-2 py-1 text-sm text-slate-900" />
                </label>
                <input name="reason" placeholder="Reason" maxLength={80} className="w-32 rounded-lg border border-slate-300 px-2 py-1" />
                <button className="rounded-lg bg-navy px-3 py-1.5 font-medium text-white hover:bg-navy-light">Add</button>
              </form>
            )}
            {offDays.length === 0 ? (
              <p className="mt-2 text-sm text-slate-500">None.</p>
            ) : (
              <ul className="mt-2 divide-y divide-slate-100 text-sm">
                {offDays.map(([date, reason]) => (
                  <li key={date} className="flex items-center justify-between py-1.5">
                    <span>
                      {formatDate(date)} <span className="text-slate-500">· {reason}</span>
                    </span>
                    {role === "parent" && (
                      <form action={removeOffDay}>
                        <input type="hidden" name="date" value={date} />
                        <button className="text-xs text-rose-600 hover:underline">Remove</button>
                      </form>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
