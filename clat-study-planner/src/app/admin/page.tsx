import { requireAdmin } from "@/lib/auth";
import { listStudents } from "@/lib/db";
import { formatDate } from "@/lib/schedule";
import { adminSetDisabled } from "../actions";
import { ResetForm } from "./reset-form";

export const metadata = { title: "Admin · CLAT 2028 Planner" };

export default async function AdminPage() {
  const { student: admin } = await requireAdmin();
  const students = await listStudents();
  const nameOf = new Map(students.map((s) => [s.id, s.display_name]));
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-navy">Admin</h1>
        <p className="mt-1 text-sm text-slate-600">{students.length} accounts. Reset a forgotten password or disable an account.</p>
      </div>
      <section className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <th className="px-4 py-2.5">Name</th>
              <th className="px-4 py-2.5">Username</th>
              <th className="px-4 py-2.5">Invited by</th>
              <th className="px-4 py-2.5">Joined</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {students.map((s) => (
              <tr key={s.id}>
                <td className="px-4 py-2.5 font-medium text-navy">
                  {s.display_name}
                  {s.is_admin && <span className="ml-1 text-xs font-normal text-slate-500">(admin)</span>}
                </td>
                <td className="px-4 py-2.5">{s.username}</td>
                <td className="px-4 py-2.5 text-slate-600">{s.invited_by ? nameOf.get(s.invited_by) : "—"}</td>
                <td className="px-4 py-2.5 text-slate-600">{formatDate(s.created_at.toISOString().slice(0, 10), { day: "numeric", month: "short", year: "numeric" })}</td>
                <td className="px-4 py-2.5">{s.disabled ? <span className="text-rose-600">Disabled</span> : "Active"}</td>
                <td className="px-4 py-2.5 text-right">
                  {s.id !== admin.id && (
                    <form action={adminSetDisabled}>
                      <input type="hidden" name="studentId" value={s.id} />
                      <input type="hidden" name="disabled" value={String(!s.disabled)} />
                      <button className={`text-xs hover:underline ${s.disabled ? "text-emerald-700" : "text-rose-600"}`}>{s.disabled ? "Enable" : "Disable"}</button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-navy">Reset a password</h2>
        <ResetForm students={students.map((s) => ({ id: s.id, name: `${s.display_name} (${s.username})` }))} />
      </section>
    </div>
  );
}
