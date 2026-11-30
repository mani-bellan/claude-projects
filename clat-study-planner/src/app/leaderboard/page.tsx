import Link from "next/link";
import { requireSession } from "@/lib/auth";
import { leaderboardData } from "@/lib/db";
import { buildSchedule, formatMinutes, todayIST, PLAN_START } from "@/lib/schedule";
import { BADGES, leaderboardRow } from "@/lib/stats";

export const metadata = { title: "Leaderboard · CLAT 2028 Planner" };

export default async function LeaderboardPage() {
  const { student } = await requireSession();
  const today = todayIST();
  const rows = (await leaderboardData())
    .map((d) => ({ id: d.student.id, name: d.student.display_name, ...leaderboardRow(buildSchedule(d.settings), d.progress, today) }))
    .sort((a, b) => b.weekCompletion - a.weekCompletion || b.currentStreak - a.currentStreak || b.totalDone - a.totalDone);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-navy">Leaderboard</h1>
        <p className="mt-1 text-sm text-slate-600">
          Ranked by how much of <strong>this week&apos;s own plan</strong> each friend has completed (Monday to today), so different timetables compete fairly.
        </p>
      </div>

      {today < PLAN_START && (
        <div className="rounded-lg border border-gold/40 bg-amber-50 px-4 py-3 text-sm text-amber-900">The plan starts on 28 Nov 2026; scores appear from then.</div>
      )}

      <section className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full min-w-[560px] text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <th className="px-4 py-2.5 w-12">#</th>
              <th className="px-4 py-2.5">Name</th>
              <th className="px-4 py-2.5">This week</th>
              <th className="px-4 py-2.5 text-right">Streak</th>
              <th className="px-4 py-2.5 text-right">Total studied</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r, i) => {
              const me = r.id === student.id;
              const pct = Math.round(r.weekCompletion * 100);
              return (
                <tr key={r.id} className={me ? "bg-amber-50" : ""}>
                  <td className="px-4 py-3 text-lg">{i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : <span className="text-sm text-slate-500">{i + 1}</span>}</td>
                  <td className="px-4 py-3 font-medium text-navy">
                    {r.name}
                    {me && <span className="ml-1 text-xs font-normal text-slate-500">(you)</span>}
                    {r.badge && (
                      <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-normal text-slate-600" title={r.badge.label}>
                        {r.badge.icon} {r.badge.label}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full rounded-full bg-emerald-500" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="tabular-nums">{pct}%</span>
                    </div>
                    <div className="text-xs text-slate-500">
                      {formatMinutes(r.weekDone)} of {formatMinutes(r.weekPlanned)}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">🔥 {r.currentStreak}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{formatMinutes(r.totalDone)}</td>
                </tr>
              );
            })}
            {rows.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                  No one on the leaderboard yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>

      <p className="text-xs text-slate-500">
        Badges: {BADGES.map((b) => `${b.icon} ${b.label}`).join(" · ")} (best streak of fully completed days).{" "}
        {student.on_leaderboard ? "You can hide yourself" : "You're hidden; you can join"} in <Link href="/settings" className="text-navy hover:underline">Settings</Link>.
        Invite friends with your code from Settings.
      </p>
    </div>
  );
}
