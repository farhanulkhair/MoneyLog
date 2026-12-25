"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  BarChart3,
  Plus,
  Handshake,
  User,
} from "lucide-react";
import { DebtSplitSheet } from "@/components/navigation/DebtSplitSheet";

function openQuickAddFromNav(
  pathname: string,
  router: ReturnType<typeof useRouter>
) {
  if (pathname === "/") {
    window.dispatchEvent(new CustomEvent("moneylog:open-quick-add"));
  } else {
    router.push("/?modal=pick");
  }
}

function NavIconLink({
  href,
  label,
  Icon,
  active,
}: {
  href: string;
  label: string;
  Icon: typeof LayoutDashboard;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      className={`flex flex-col items-center justify-end gap-1 py-2 min-h-[52px] transition-colors cursor-pointer ${active ? "text-[#86B9E1]" : "text-nav-fg/70 hover:text-nav-fg"
        }`}
    >
      <Icon size={20} strokeWidth={active ? 2.4 : 1.9} />
      <span className="text-[10px] font-medium leading-none">{label}</span>
    </Link>
  );
}

export function BottomNav() {
  const pathname = usePathname();
  const router = useRouter();
  const [showDebtSplit, setShowDebtSplit] = useState(false);

  const isDebtOrSplit =
    pathname.startsWith("/hutang") || pathname.startsWith("/split-bill");

  return (
    <>
      <nav
        className="fixed inset-x-0 bottom-0 z-50 md:hidden"
        aria-label="Navigasi utama"
      >
        <div className="mx-auto max-w-lg px-3 pb-[max(6px,env(safe-area-inset-bottom))]">
          <div className="relative overflow-visible rounded-2xl bg-nav-bg border border-white/10 shadow-[0_8px_28px_rgba(0,0,0,0.28)]">
            <div className="relative z-[2] grid min-w-0 grid-cols-5 items-end px-1 pt-1.5 pb-1.5">
              <div className="flex min-w-0 justify-center">
                <NavIconLink
                  href="/"
                  label="Beranda"
                  Icon={LayoutDashboard}
                  active={pathname === "/"}
                />
              </div>

              <div className="flex min-w-0 justify-center">
                <NavIconLink
                  href="/laporan"
                  label="Laporan"
                  Icon={BarChart3}
                  active={pathname.startsWith("/laporan")}
                />
              </div>

              <div className="relative flex min-h-[52px] min-w-0 justify-center">
                <button
                  type="button"
                  suppressHydrationWarning
                  onClick={() => openQuickAddFromNav(pathname, router)}
                  className="pointer-events-auto absolute left-1/2 top-0 z-[6] flex -translate-x-1/2 -translate-y-[42%] cursor-pointer"
                  aria-label="Tambah transaksi"
                  title="Pengeluaran atau uang masuk"
                >
                  <span className="flex h-13 w-13 items-center justify-center rounded-full border-[3px] border-background bg-primary text-primary-foreground shadow-lg transition-transform active:scale-95">
                    <Plus size={26} strokeWidth={2.6} />
                  </span>
                </button>
              </div>

              <div className="flex min-w-0 justify-center">
                <button
                  type="button"
                  onClick={() => setShowDebtSplit(true)}
                  className={`flex flex-col items-center justify-end gap-1 py-2 min-h-[52px] transition-colors cursor-pointer ${isDebtOrSplit
                      ? "text-[#86B9E1]"
                      : "text-nav-fg/70 hover:text-nav-fg"
                    }`}
                >
                  <Handshake size={20} strokeWidth={isDebtOrSplit ? 2.4 : 1.9} />
                  <span className="text-[10px] font-medium leading-none">
                    Hutang
                  </span>
                </button>
              </div>

              <div className="flex min-w-0 justify-center">
                <NavIconLink
                  href="/profil"
                  label="Profil"
                  Icon={User}
                  active={pathname.startsWith("/profil")}
                />
              </div>
            </div>
          </div>
        </div>
      </nav>

      <DebtSplitSheet
        isOpen={showDebtSplit}
        onClose={() => setShowDebtSplit(false)}
      />
    </>
  );
}
