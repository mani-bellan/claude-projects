import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { currentRole } from "@/lib/auth";
import { NavLinks } from "@/components/nav-links";
import { logout } from "./actions";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "CLAT 2028 Study Planner",
  description: "Daily CLAT study timetable and progress tracker, 28 Nov 2026 – 30 Nov 2027.",
};

export const viewport: Viewport = { themeColor: "#13294b" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const role = await currentRole();
  return (
    <html lang="en" className={inter.variable}>
      <body className="min-h-screen font-sans antialiased">
        {role && (
          <header className="bg-navy text-white">
            <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
              <div className="font-semibold tracking-tight">
                CLAT 2028 <span className="text-gold">Planner</span>
              </div>
              <NavLinks />
              <form action={logout} className="ml-auto flex items-center gap-3 text-sm">
                <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs">{role === "kid" ? "Student" : "Parent"}</span>
                <button className="text-white/70 hover:text-white">Log out</button>
              </form>
            </div>
          </header>
        )}
        <main className="mx-auto max-w-5xl px-4 py-6">{children}</main>
      </body>
    </html>
  );
}
