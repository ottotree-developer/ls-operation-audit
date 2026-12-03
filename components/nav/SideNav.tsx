"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut } from "@/app/actions";
import { LsOpsMark } from "@/components/LsOpsMark";
import { clearAllLocalData, pullOutlets } from "@/lib/offline/repository";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Icons } from "./NavIcons";

type NavLink = { href: string; label: string; adminLabel?: string; adminOnly?: boolean; icon: keyof typeof Icons };
export const LINKS: NavLink[] = [
  { href: "/", label: "Main Page", icon: "home" },
  { href: "/dashboard", label: "Dashboard", icon: "dashboard" },
  { href: "/history", label: "Audit History Record", icon: "history" },
  { href: "/outlets", label: "Manage Outlets", adminOnly: true, icon: "outlets" },
  { href: "/team", label: "My Profile", adminLabel: "Auditors", icon: "team" },
];

/** Which nav entry a path belongs to (for the active state and the top-bar title). */
export function sectionFor(pathname: string, isAdmin: boolean) {
  if (pathname.startsWith("/audits/") && /\/(detail|rectify)$/.test(pathname)) return { href: "/history", label: "Audit History Record" };
  if (pathname.startsWith("/audits/")) return { href: "/", label: "Audit in progress" };
  if (pathname.startsWith("/outlets/") && pathname.endsWith("/history")) return { href: "/history", label: "Outlet history" };
  const hit = [...LINKS].sort((a, b) => b.href.length - a.href.length).find((l) => (l.href === "/" ? pathname === "/" : pathname.startsWith(l.href)));
  return hit ? { href: hit.href, label: isAdmin && hit.adminLabel ? hit.adminLabel : hit.label } : { href: "/", label: "" };
}

function NavBody({ userEmail, role, onNavigate, onClear }: { userEmail?: string | null; role?: "admin" | "auditor"; onNavigate?: () => void; onClear: () => void }) {
  const isAdmin = role === "admin";
  const pathname = usePathname();
  const current = sectionFor(pathname, isAdmin).href;
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-12 items-center gap-2.5 px-3">
        <LsOpsMark size={24} />
        <span className="min-w-0">
          <span className="block truncate text-[14px] font-semibold leading-tight">LS Operation Audit</span>
          <span className="block truncate text-[11.5px] text-faint leading-tight">Loud Speaker · Operations</span>
        </span>
      </div>

      <ul className="flex-1 space-y-px px-2 pt-1">
        {LINKS.filter((l) => isAdmin || !l.adminOnly).map((link) => (
          <li key={link.href}>
            <Link href={link.href} onClick={onNavigate} aria-current={current === link.href ? "page" : undefined} className="nav-item">
              {Icons[link.icon]}
              {isAdmin && link.adminLabel ? link.adminLabel : link.label}
            </Link>
          </li>
        ))}
      </ul>

      {userEmail && (
        <div className="space-y-2 border-t border-border px-3 py-3">
          <div className="flex items-center gap-2.5">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-hover text-[12px] font-semibold uppercase text-muted">{userEmail.slice(0, 1)}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-medium">{userEmail}</span>
              {role && <span className="block text-[11.5px] text-faint">{isAdmin ? "Admin" : "Auditor"}</span>}
            </span>
          </div>
          <form action={signOut}>
            <button type="submit" className="nav-item w-full !min-h-[30px] !px-2 text-[13px]">
              {Icons.signout}Sign out
            </button>
          </form>
          <button type="button" onClick={onClear} className="px-2 text-[11.5px] text-faint hover:text-muted">
            Clear local data on this device
          </button>
        </div>
      )}
    </div>
  );
}

/** Persistent sidebar on wide screens; a slide-in drawer (opened from the top bar) on phones. */
export function SideNav({ userEmail, role }: { userEmail?: string | null; role?: "admin" | "auditor" }) {
  const [open, setOpen] = useState(false);
  const [confirmingClear, setConfirmingClear] = useState(false);
  const router = useRouter();

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-60 border-r border-border bg-sunk lg:block" aria-label="Navigation">
        <NavBody userEmail={userEmail} role={role} onClear={() => setConfirmingClear(true)} />
      </aside>

      <button type="button" onClick={() => setOpen(true)} aria-label="Open menu" className="-ml-1.5 grid h-8 w-8 place-items-center rounded-md text-muted hover:bg-hover lg:hidden">
        {Icons.menu}
      </button>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button type="button" aria-label="Close menu" onClick={() => setOpen(false)} className="absolute inset-0 bg-black/25" />
          <nav role="dialog" aria-modal="true" aria-label="Navigation" className="absolute inset-y-0 left-0 w-72 max-w-[82vw] border-r border-border bg-sunk shadow-[0_8px_30px_rgba(15,15,15,.12)]">
            <button type="button" onClick={() => setOpen(false)} aria-label="Close menu" className="absolute right-2 top-3 grid h-7 w-7 place-items-center rounded-md text-muted hover:bg-hover">
              {Icons.close}
            </button>
            <NavBody userEmail={userEmail} role={role} onNavigate={() => setOpen(false)} onClear={() => setConfirmingClear(true)} />
          </nav>
        </div>
      )}

      {confirmingClear && (
        <ConfirmDialog
          title="Clear local data?"
          description="Removes every audit, draft, and cached outlet stored on this device's browser. Anything not already synced to the server will be lost for good. This does not touch data on the server or other devices."
          confirmLabel="Clear Local Data"
          onConfirm={async () => {
            await clearAllLocalData();
            await pullOutlets();
            setConfirmingClear(false);
            setOpen(false);
            router.replace("/");
          }}
          onClose={() => setConfirmingClear(false)}
        />
      )}
    </>
  );
}
