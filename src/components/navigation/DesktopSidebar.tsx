"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  BarChart3,
  Handshake,
  User,
  Wallet,
} from "lucide-react";
import { DebtSplitSheet } from "@/components/navigation/DebtSplitSheet";

export function DesktopSidebar() {
  const pathname = usePathname();
  const [showDebtSplit, setShowDebtSplit] = useState(false);

  const isDebtOrSplit =
    pathname.startsWith("/hutang") || pathname.startsWith("/split-bill");

  const linkClass = (active: boolean) =>
    `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
      active
        ? "bg-primary-soft text-primary font-semibold"
        : "text-muted hover:bg-surface-subtle hover:text-foreground"
    }`;

  return (
    <>
      <aside className="hidden md:flex md:w-60 md:flex-col md:fixed md:inset-y-0 bg-surface border-r border-border">
        <div className="flex items-center gap-2.5 px-5 py-4 border-b border-border">
          <div className="w-8 h-8 bg-primary text-primary-foreground rounded-xl flex items-center justify-center shadow-xs">
            <Wallet size={17} />
          </div>
          <span className="text-base font-bold text-foreground tracking-[-0.02em]">
            MoneyLog
          </span>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Navigasi samping">
          <Link href="/" className={linkClass(pathname === "/")}>
            <LayoutDashboard size={18} />
            Beranda
          </Link>

          <Link
            href="/laporan"
            className={linkClass(pathname.startsWith("/laporan"))}
          >
            <BarChart3 size={18} />
            Laporan
          </Link>

          <button
            type="button"
            onClick={() => setShowDebtSplit(true)}
            className={`w-full text-left ${linkClass(isDebtOrSplit)}`}
          >
            <Handshake size={18} />
            Hutang & Split
          </button>

          <Link
            href="/profil"
            className={linkClass(pathname.startsWith("/profil"))}
          >
            <User size={18} />
            Profil
          </Link>
        </nav>

        <div className="px-5 py-3.5 border-t border-border">
          <p className="text-[11px] text-muted-light">MoneyLog v2.0</p>
        </div>
      </aside>

      <DebtSplitSheet
        isOpen={showDebtSplit}
        onClose={() => setShowDebtSplit(false)}
      />
    </>
  );
}
