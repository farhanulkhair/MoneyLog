"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import { useTheme, type ThemeMode } from "@/components/providers/ThemeProvider";
import { CategoryPersonalization } from "@/components/profil/CategoryPersonalization";
import { DailyLimitSettingsCard } from "@/components/profil/DailyLimitSettingsCard";
import { WidgetSettingsCard } from "@/components/profil/WidgetSettingsCard";
import { SyncIndicator } from "@/components/offline/SyncIndicator";
import { ProfileSkeleton } from "@/components/ui/Skeleton";
import { getOutboxItems } from "@/lib/offline/outbox";
import { clearAllOfflineData } from "@/lib/offline/db";
import {
  LogOut,
  User,
  Mail,
  Calendar,
  Shield,
  ChevronRight,
  Sparkles,
  Lock,
  Monitor,
  Sun,
  Moon,
} from "lucide-react";
import { format } from "date-fns";
import { id as localeId } from "date-fns/locale";

type ProfileTab = "profil" | "personalisasi";

const THEME_OPTIONS: { value: ThemeMode; label: string; Icon: typeof Sun }[] = [
  { value: "system", label: "Sistem", Icon: Monitor },
  { value: "light", label: "Terang", Icon: Sun },
  { value: "dark", label: "Gelap", Icon: Moon },
];

function ProfileContent() {
  const searchParams = useSearchParams();
  const initialTab: ProfileTab =
    searchParams.get("tab") === "personalisasi" ? "personalisasi" : "profil";

  const [tab, setTab] = useState<ProfileTab>(initialTab);
  const [user, setUser] = useState<{
    email: string;
    fullName: string;
    createdAt: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);
  const [showEditName, setShowEditName] = useState(false);
  const [editNameValue, setEditNameValue] = useState("");
  const [updatingName, setUpdatingName] = useState(false);

  const supabase = createClient();
  const router = useRouter();
  const confirm = useConfirm();
  const toast = useToast();
  const { mode, setMode } = useTheme();

  useEffect(() => {
    const t = searchParams.get("tab");
    if (t === "personalisasi") setTab("personalisasi");
  }, [searchParams]);

  useEffect(() => {
    async function loadProfile() {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        const authUser = session?.user;
        if (authUser) {
          let fullName = authUser.user_metadata?.full_name ?? "Pengguna";
          if (navigator.onLine) {
            const { data: profile } = await supabase
              .from("profiles")
              .select("*")
              .eq("id", authUser.id)
              .single();
            if (profile?.full_name) fullName = profile.full_name;
          }
          setUser({
            email: authUser.email ?? "",
            fullName,
            createdAt: authUser.created_at,
          });
          setEditNameValue(fullName);
        }
      } finally {
        setLoading(false);
      }
    }
    void loadProfile();
  }, [supabase]);

  const handleLogout = async () => {
    const pending = await getOutboxItems().catch(() => []);
    if (pending.length > 0) {
      const proceed = await confirm({
        title: `Masih ada ${pending.length} data belum tersinkron`,
        description:
          "Jika keluar sekarang, perubahan offline yang belum terkirim ke server akan terhapus dari perangkat ini.",
        confirmLabel: "Tetap Keluar",
        cancelLabel: "Batal",
        variant: "danger",
      });
      if (!proceed) return;
    } else {
      const ok = await confirm({
        title: "Keluar dari akun?",
        description: "Kamu perlu masuk kembali untuk melihat catatan keuanganmu.",
        confirmLabel: "Keluar",
        cancelLabel: "Batal",
        variant: "danger",
      });
      if (!ok) return;
    }

    setLoggingOut(true);
    await clearAllOfflineData().catch(() => {});
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  };

  const handleUpdateName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editNameValue.trim() || !user) return;
    setUpdatingName(true);
    try {
      const {
        data: { user: authUser },
      } = await supabase.auth.getUser();
      if (authUser) {
        const cleanedName = editNameValue.trim();

        const { error: dbError } = await supabase
          .from("profiles")
          .update({ full_name: cleanedName })
          .eq("id", authUser.id);
        if (dbError) throw dbError;

        const { error: authError } = await supabase.auth.updateUser({
          data: { full_name: cleanedName },
        });
        if (authError) throw authError;

        setUser((prev) => (prev ? { ...prev, fullName: cleanedName } : null));
        setShowEditName(false);
        toast.success("Nama berhasil diperbarui.");
      }
    } catch (err) {
      console.error("Error updating name:", err);
      toast.error("Gagal memperbarui nama. Periksa koneksi lalu coba lagi.");
    } finally {
      setUpdatingName(false);
    }
  };

  if (loading) {
    return <ProfileSkeleton />;
  }

  return (
    <div className="max-w-lg mx-auto px-4 py-5 sm:py-6 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-lg font-bold text-foreground tracking-[-0.01em]">
          Profil
        </h1>
        <SyncIndicator />
      </div>

      <div
        className="flex gap-1 p-1 bg-surface-subtle rounded-xl"
        role="tablist"
        aria-label="Bagian profil"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === "profil"}
          onClick={() => setTab("profil")}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-sm font-medium transition-all cursor-pointer ${
            tab === "profil"
              ? "bg-surface text-foreground shadow-sm ring-1 ring-border"
              : "text-muted hover:text-foreground"
          }`}
        >
          <User size={15} className="shrink-0" />
          Akun
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "personalisasi"}
          onClick={() => setTab("personalisasi")}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-sm font-medium transition-all cursor-pointer ${
            tab === "personalisasi"
              ? "bg-surface text-foreground shadow-sm ring-1 ring-border"
              : "text-muted hover:text-foreground"
          }`}
        >
          <Sparkles size={15} className="shrink-0" />
          Personalisasi
        </button>
      </div>

      {tab === "profil" ? (
        <>
          <Card>
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 bg-primary text-primary-foreground rounded-2xl flex items-center justify-center text-xl font-bold shrink-0">
                {user?.fullName?.charAt(0)?.toUpperCase() ?? "U"}
              </div>
              <div className="flex-1 min-w-0">
                <h2 className="text-base font-bold text-foreground truncate">
                  {user?.fullName}
                </h2>
                <p className="text-sm text-muted truncate">{user?.email}</p>
              </div>
            </div>
          </Card>

          {/* Theme selector */}
          <Card>
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-sm font-semibold text-foreground">
                  Tampilan
                </h3>
                <p className="text-xs text-muted mt-0.5">
                  Pilih tema terang, gelap, atau ikuti perangkat
                </p>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-surface-subtle rounded-xl">
              {THEME_OPTIONS.map(({ value, label, Icon }) => {
                const active = mode === value;
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setMode(value)}
                    aria-pressed={active}
                    className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                      active
                        ? "bg-surface text-foreground shadow-sm ring-1 ring-border"
                        : "text-muted hover:text-foreground"
                    }`}
                  >
                    <Icon size={14} />
                    {label}
                  </button>
                );
              })}
            </div>
          </Card>

          <Card padding={false}>
            <div className="divide-y divide-border">
              <InfoRow
                icon={<User size={17} />}
                label="Nama"
                value={user?.fullName ?? "-"}
                onClick={() => {
                  if (user) {
                    setEditNameValue(user.fullName);
                    setShowEditName(true);
                  }
                }}
              />
              <InfoRow
                icon={<Mail size={17} />}
                label="Email"
                value={user?.email ?? "-"}
              />
              <InfoRow
                icon={<Calendar size={17} />}
                label="Bergabung"
                value={
                  user?.createdAt
                    ? format(new Date(user.createdAt), "d MMMM yyyy", {
                        locale: localeId,
                      })
                    : "-"
                }
              />
              <InfoRow
                icon={<Shield size={17} />}
                label="Keamanan"
                value="Email & Password"
              />
            </div>
          </Card>

          <Button
            variant="danger"
            size="lg"
            className="w-full"
            onClick={handleLogout}
            disabled={loggingOut}
          >
            <LogOut size={17} />
            {loggingOut ? "Keluar..." : "Keluar dari Akun"}
          </Button>

          <Modal
            isOpen={showEditName}
            onClose={() => setShowEditName(false)}
            title="Ubah Nama Pengguna"
          >
            <form onSubmit={handleUpdateName} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-muted mb-1.5">
                  Nama Lengkap Baru
                </label>
                <input
                  type="text"
                  value={editNameValue}
                  onChange={(e) => setEditNameValue(e.target.value)}
                  placeholder="Masukkan nama lengkap Anda"
                  className="w-full px-3.5 py-2.5 text-sm bg-surface-subtle/50 border border-border rounded-xl text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                  required
                  autoFocus
                />
              </div>
              <Button type="submit" className="w-full" disabled={updatingName}>
                {updatingName ? "Memperbarui..." : "Simpan Perubahan"}
              </Button>
            </form>
          </Modal>
        </>
      ) : (
        <div className="space-y-4">
          <DailyLimitSettingsCard />
          <WidgetSettingsCard />
          <CategoryPersonalization />
        </div>
      )}
    </div>
  );
}

export default function ProfilePage() {
  return (
    <Suspense fallback={<ProfileSkeleton />}>
      <ProfileContent />
    </Suspense>
  );
}

function InfoRow({
  icon,
  label,
  value,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  onClick?: () => void;
}) {
  const isClickable = !!onClick;
  return (
    <div
      role={isClickable ? "button" : undefined}
      tabIndex={isClickable ? 0 : undefined}
      onClick={onClick}
      onKeyDown={
        isClickable
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      className={`flex items-center gap-3 px-5 py-3.5 ${
        isClickable
          ? "cursor-pointer hover:bg-surface-subtle/50 transition-colors focus:outline-none"
          : ""
      }`}
    >
      <span className="text-muted">{icon}</span>
      <div className="flex-1 min-w-0">
        <p className="text-[11px] text-muted">{label}</p>
        <p className="text-sm font-medium text-foreground truncate">{value}</p>
      </div>
      {isClickable ? (
        <ChevronRight size={16} className="text-muted-light shrink-0" />
      ) : (
        <Lock size={14} className="text-muted-light shrink-0" />
      )}
    </div>
  );
}
