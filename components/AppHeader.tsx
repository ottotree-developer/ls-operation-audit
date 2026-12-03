"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SyncStatusBadge } from "./SyncStatusBadge";
import { SideNav, sectionFor } from "./nav/SideNav";
import { LsOpsMark } from "./LsOpsMark";

/** Notion-style top bar: menu (phones), a quiet breadcrumb, and sync status on the right. */
export function AppHeader({ userEmail, role }: { userEmail?: string | null; role?: "admin" | "auditor" }) {
  const pathname = usePathname();
  const sec = sectionFor(pathname, role === "admin");
  return (
    <header className="sticky top-0 z-10 h-12 border-b border-border bg-background lg:pl-60">
      <div className="mx-auto flex h-full max-w-3xl items-center justify-between gap-3 px-4">
        <div className="flex min-w-0 items-center gap-1.5 text-[14px]">
          <SideNav userEmail={userEmail} role={role} />
          <Link href="/" className="flex min-w-0 shrink-0 items-center gap-2 rounded-md px-1 py-1 hover:bg-hover lg:hidden">
            <LsOpsMark size={20} />
            <span className="font-semibold">LS Audit</span>
          </Link>
          {sec.label && (
            <>
              <span className="text-faint lg:hidden">/</span>
              <Link href={sec.href} className="truncate rounded-md px-1 py-1 text-muted hover:bg-hover hover:text-foreground">{sec.label}</Link>
            </>
          )}
        </div>
        <SyncStatusBadge />
      </div>
    </header>
  );
}

/** Pushes page content right of the fixed desktop sidebar. */
export function ContentFrame({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-1 flex-col lg:pl-60">{children}</div>;
}
