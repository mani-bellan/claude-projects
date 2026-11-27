"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Today" },
  { href: "/calendar", label: "Calendar" },
  { href: "/progress", label: "Progress" },
  { href: "/plan", label: "Plan" },
];

export function NavLinks() {
  const path = usePathname();
  return (
    <nav className="order-last flex w-full gap-1 text-sm sm:order-none sm:w-auto">
      {LINKS.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          className={`rounded-md px-3 py-1.5 ${path === l.href ? "bg-white/15 text-white" : "text-white/70 hover:text-white"}`}
        >
          {l.label}
        </Link>
      ))}
    </nav>
  );
}
