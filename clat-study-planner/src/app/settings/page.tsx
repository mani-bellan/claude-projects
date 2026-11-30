import { requireSession } from "@/lib/auth";
import { getSettings } from "@/lib/db";
import { addDays, formatDate, isWeekA, patternFor, PLAN_END, PLAN_START, todayIST, weekday } from "@/lib/schedule";
import { addOffDay, removeOffDay, updateLongSunday } from "../actions";
import { AccountForm } from "./account-form";
import { TimetableForm } from "./timetable-form";

export const metadata = { title: "Settings · CLAT 2028 Planner" };

const card = "rounded-xl border border-slate-200 bg-white p-5 shadow-sm";

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ welcome?: string; saved?: string }> }) {
  const { student, role } = await requireSession();
  const { welcome, saved } = await searchParams;
  const settings = await getSettings(student.id);
  const today = todayIST() < PLAN_START ? PLAN_START : todayIST();
  const pattern = patternFor(settings.timetable, today);
  const offDays = [...settings.offDays.entries()].sort(([a], [b]) => a.localeCompare(b));
  // For the fixed timetable: the next two Sundays (today if it is Sunday); one of them
  // is the long-class Sunday.
  const sunday = addDays(today, (7 - weekday(today)) % 7);
  const sundays = [sunday, addDays(sunday, 7)];
  const longSunday = sundays.find((d) => isWeekA(d, pattern.weekAStart)) ?? sundays[0];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-navy">Settings</h1>

      {welcome && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          Welcome, {student.display_name}! Set up your weekly timetable below to match your classes. You can change it any time.
        </div>
      )}
      {saved && <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">Timetable saved. It applies from tomorrow.</div>}

      <section className={card}>
        <h2 className="font-semibold text-navy">Weekly timetable</h2>
        {student.fixed_timetable ? (
          <>
            <p className="mt-1 text-sm text-slate-600">
              This account follows the original plan: study Monday–Friday, 2 hours of Mock Preparation on Saturday, and Sundays alternating between a rest day (4-hour
              class) and a 1-hour light day (2-hour class).
            </p>
            <form action={updateLongSunday} className="mt-3 flex flex-wrap items-center gap-2 text-sm">
              <span className="text-slate-700">Next 4-hour class Sunday:</span>
              <select name="date" defaultValue={longSunday} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5">
                {sundays.map((d) => (
                  <option key={d} value={d}>
                    {formatDate(d)}
                  </option>
                ))}
              </select>
              <button className="rounded-lg bg-navy px-3 py-1.5 font-medium text-white hover:bg-navy-light">Save</button>
            </form>
          </>
        ) : (
          <TimetableForm pattern={pattern} currentWeekIsA={isWeekA(today, pattern.weekAStart)} />
        )}
      </section>

      <section className={card}>
        <h2 className="font-semibold text-navy">Days off</h2>
        <p className="mt-1 text-sm text-slate-600">Exams, holidays or travel. No study is planned on these days.</p>
        <form action={addOffDay} className="mt-3 flex flex-wrap items-end gap-2 text-sm">
          <label className="flex flex-col text-xs text-slate-500">
            From
            <input type="date" name="from" required min={PLAN_START} max={PLAN_END} className="rounded-lg border border-slate-300 px-2 py-1 text-sm text-slate-900" />
          </label>
          <label className="flex flex-col text-xs text-slate-500">
            To (optional)
            <input type="date" name="to" min={PLAN_START} max={PLAN_END} className="rounded-lg border border-slate-300 px-2 py-1 text-sm text-slate-900" />
          </label>
          <input name="reason" placeholder="Reason" maxLength={80} className="w-36 rounded-lg border border-slate-300 px-2 py-1" />
          <button className="rounded-lg bg-navy px-3 py-1.5 font-medium text-white hover:bg-navy-light">Add</button>
        </form>
        {offDays.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">None.</p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100 text-sm">
            {offDays.map(([date, reason]) => (
              <li key={date} className="flex items-center justify-between py-1.5">
                <span>
                  {formatDate(date)} <span className="text-slate-500">· {reason}</span>
                </span>
                <form action={removeOffDay}>
                  <input type="hidden" name="date" value={date} />
                  <button className="text-xs text-rose-600 hover:underline">Remove</button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      {role === "kid" && (
        <section className={card}>
          <h2 className="font-semibold text-navy">Invite friends</h2>
          <p className="mt-1 text-sm text-slate-600">Friends sign up at this site with your invite code:</p>
          <p className="mt-2 inline-block rounded-lg bg-slate-100 px-4 py-2 font-mono text-lg tracking-widest text-navy">{student.invite_code}</p>
        </section>
      )}

      <section className={card}>
        <h2 className="font-semibold text-navy">Account</h2>
        <p className="mt-1 text-sm text-slate-600">
          Signed in as <strong>{role === "kid" ? student.display_name : `${student.display_name}'s parent`}</strong> · username <strong>{student.username}</strong>
        </p>
        <AccountForm role={role} displayName={student.display_name} onLeaderboard={student.on_leaderboard} hasParent={Boolean(student.parent_password_hash)} />
      </section>
    </div>
  );
}
