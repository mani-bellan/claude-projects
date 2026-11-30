import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { currentSession } from "@/lib/auth";
import { NavLinks } from "@/components/nav-links";
import { ScalesIcon } from "@/components/scales-icon";
import { logout } from "./actions";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "CLAT 2028 Study Planner",
  description: "Daily CLAT study timetable, progress tracker and friends leaderboard, 28 Nov 2026 – 30 Nov 2027.",
};

export const viewport: Viewport = { themeColor: "#13294b" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const session = await currentSession();
  const role = session?.role;
  return (
    <html lang="en" className={inter.variable}>
      <body className="relative isolate min-h-screen font-sans antialiased">
        {role && (
          <header className="bg-navy text-white">
            <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
              <div className="flex items-center gap-2 font-semibold tracking-tight">
                <ScalesIcon className="h-5 w-5 text-gold" />
                <span>
                  CLAT 2028 <span className="text-gold">Planner</span>
                </span>
              </div>
              <NavLinks admin={Boolean(session?.student.is_admin && role === "kid")} />
              <form action={logout} className="ml-auto flex items-center gap-3 text-sm">
                <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs">{role === "kid" ? session!.student.display_name : `${session!.student.display_name}\u2019s parent`}</span>
                <button className="text-white/70 hover:text-white">Log out</button>
              </form>
            </div>
          </header>
        )}
        {role ? <main className="mx-auto max-w-5xl px-4 py-6">{children}</main> : children}
      </body>
    </html>
  );
}
