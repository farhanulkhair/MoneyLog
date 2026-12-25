"use client";

import Link from "next/link";
import { useEffect, useState, useCallback } from "react";
import {
  Receipt,
  Plus,
  Trash2,
  Check,
  Clock,
  CheckCircle,
  Edit2,
} from "lucide-react";
import { format } from "date-fns";
import { id as localeId } from "date-fns/locale";

import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { EmptyState } from "@/components/ui/EmptyState";
import { HutangSkeleton } from "@/components/ui/Skeleton";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import { SyncIndicator } from "@/components/offline/SyncIndicator";
import {
  getDebtPeople,
  addDebtPerson,
  deleteDebtPerson,
  getDebtsByPerson,
  addDebt,
  updateDebtPaidStatus,
  payAllDebtsForPerson,
  deleteDebt,
  formatRupiah,
  updateDebt,
} from "@/lib/queries";

type TabType = "active" | "completed";

interface Person {
  id: string;
  name: string;
  created_at: string;
}

interface Debt {
  id: string;
  person_id: string;
  description: string;
  amount: number;
  is_paid: boolean;
  created_at: string;
}

export default function HutangPage() {
  const [mounted, setMounted] = useState(false);
  const [activeTab, setActiveTab] = useState<TabType>("active");
  const [people, setPeople] = useState<Person[]>([]);
  const [debtsMap, setDebtsMap] = useState<Record<string, Debt[]>>({});
  const [loading, setLoading] = useState(true);

  // Modals state
  const [showAddPerson, setShowAddPerson] = useState(false);
  const [newPersonName, setNewPersonName] = useState("");
  const [selectedPerson, setSelectedPerson] = useState<Person | null>(null);

  // Add/Edit Debt state (inside details modal)
  const [debtDesc, setDebtDesc] = useState("");
  const [debtAmount, setDebtAmount] = useState("");
  const [editingDebt, setEditingDebt] = useState<Debt | null>(null);
  const [submittingDebt, setSubmittingDebt] = useState(false);
  const [submittingPerson, setSubmittingPerson] = useState(false);

  const confirm = useConfirm();
  const toast = useToast();

  useEffect(() => {
    setMounted(true);
  }, []);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const allPeople = await getDebtPeople();
      setPeople(allPeople);

      // Fetch debts for all people
      const debtsData: Record<string, Debt[]> = {};
      await Promise.all(
        allPeople.map(async (person) => {
          const personDebts = await getDebtsByPerson(person.id);
          debtsData[person.id] = personDebts;
        })
      );
      setDebtsMap(debtsData);
    } catch (err) {
      console.error("Error fetching debts data:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (mounted) {
      fetchData();
    }
  }, [mounted, fetchData]);

  // Separate people based on whether they have active (unpaid) debts
  const categorizedPeople = people.map((person) => {
    const personDebts = debtsMap[person.id] ?? [];
    const activeDebts = personDebts.filter((d) => !d.is_paid);
    const completedDebts = personDebts.filter((d) => d.is_paid);
    const totalActive = activeDebts.reduce((sum, d) => sum + d.amount, 0);
    const totalCompleted = completedDebts.reduce((sum, d) => sum + d.amount, 0);

    return {
      ...person,
      debts: personDebts,
      activeDebts,
      completedDebts,
      totalActive,
      totalCompleted,
    };
  });

  const activePeopleList = categorizedPeople.filter((p) => p.activeDebts.length > 0);
  // Completed list has people who have completed debts AND no active debts
  const completedPeopleList = categorizedPeople.filter(
    (p) => p.completedDebts.length > 0 && p.activeDebts.length === 0
  );
  // Also people with no debts at all (just empty names created by user) default to Active tab so they can add debts easily
  const emptyPeopleList = categorizedPeople.filter((p) => p.debts.length === 0);

  const displayedPeople =
    activeTab === "active" ? [...activePeopleList, ...emptyPeopleList] : completedPeopleList;

  // Handlers
  const handleAddPerson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPersonName.trim()) return;
    setSubmittingPerson(true);
    try {
      await addDebtPerson(newPersonName);
      setNewPersonName("");
      setShowAddPerson(false);
      await fetchData();
    } catch (err) {
      console.error(err);
    } finally {
      setSubmittingPerson(false);
    }
  };

  const handleDeletePerson = async (personId: string) => {
    const ok = await confirm({
      title: "Hapus nama & riwayat hutang?",
      description: "Semua catatan hutang untuk orang ini akan ikut terhapus.",
      confirmLabel: "Hapus",
      cancelLabel: "Batal",
      variant: "danger",
    });
    if (!ok) return;
    try {
      await deleteDebtPerson(personId);
      setSelectedPerson(null);
      toast.success("Data hutang berhasil dihapus.");
      await fetchData();
    } catch (err) {
      console.error(err);
      toast.error("Gagal menghapus data hutang.");
    }
  };

  const handleSaveDebtEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPerson || !debtDesc.trim() || !debtAmount) return;
    setSubmittingDebt(true);
    try {
      if (editingDebt) {
        await updateDebt(editingDebt.id, {
          description: debtDesc,
          amount: Number(debtAmount),
        });
        setEditingDebt(null);
      } else {
        await addDebt({
          person_id: selectedPerson.id,
          description: debtDesc,
          amount: Number(debtAmount),
        });
      }
      setDebtDesc("");
      setDebtAmount("");

      // Keep details open but refresh data
      const allPeople = await getDebtPeople();
      setPeople(allPeople);
      const personDebts = await getDebtsByPerson(selectedPerson.id);
      setDebtsMap((prev) => ({ ...prev, [selectedPerson.id]: personDebts }));
    } catch (err) {
      console.error(err);
    } finally {
      setSubmittingDebt(false);
    }
  };

  const handleSettleItem = async (debtId: string, currentStatus: boolean) => {
    try {
      await updateDebtPaidStatus(debtId, !currentStatus);
      if (selectedPerson) {
        const personDebts = await getDebtsByPerson(selectedPerson.id);
        setDebtsMap((prev) => ({ ...prev, [selectedPerson.id]: personDebts }));
      }
      await fetchData();
    } catch (err) {
      console.error(err);
    }
  };

  const handleSettleAll = async (personId: string) => {
    const ok = await confirm({
      title: "Lunasi semua hutang aktif?",
      description: "Seluruh catatan hutang aktif orang ini akan ditandai lunas.",
      confirmLabel: "Lunasi Semua",
      cancelLabel: "Batal",
    });
    if (!ok) return;
    try {
      await payAllDebtsForPerson(personId);
      if (selectedPerson) {
        const personDebts = await getDebtsByPerson(selectedPerson.id);
        setDebtsMap((prev) => ({ ...prev, [selectedPerson.id]: personDebts }));
      }
      toast.success("Semua hutang ditandai lunas.");
      await fetchData();
    } catch (err) {
      console.error(err);
      toast.error("Gagal melunasi hutang.");
    }
  };

  const handleDeleteDebtEntry = async (debtId: string) => {
    const ok = await confirm({
      title: "Hapus catatan hutang ini?",
      description: "Catatan yang dihapus tidak dapat dikembalikan.",
      confirmLabel: "Hapus",
      cancelLabel: "Batal",
      variant: "danger",
    });
    if (!ok) return;
    try {
      await deleteDebt(debtId);
      if (selectedPerson) {
        const personDebts = await getDebtsByPerson(selectedPerson.id);
        setDebtsMap((prev) => ({ ...prev, [selectedPerson.id]: personDebts }));
      }
      toast.success("Catatan hutang dihapus.");
      await fetchData();
    } catch (err) {
      console.error(err);
      toast.error("Gagal menghapus catatan hutang.");
    }
  };

  if (!mounted) {
    return (
      <div className="max-w-3xl mx-auto px-4 md:px-6 py-5">
        <HutangSkeleton />
      </div>
    );
  }

  // Find active details for modal
  const selectedDetails = selectedPerson
    ? categorizedPeople.find((p) => p.id === selectedPerson.id)
    : null;

  return (
    <>
      {/* Header */}
      <header className="bg-surface/95 backdrop-blur-sm border-b border-border sticky top-0 z-40">
        <div className="max-w-3xl mx-auto px-4 md:px-6 py-3.5 md:py-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-base md:text-lg font-bold text-foreground tracking-[-0.01em] truncate">
              Pencatatan Hutang
            </h1>
            <p className="text-xs text-muted truncate">
              Catat hutang teman atau keluarga
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <SyncIndicator />
            <div className="flex items-center gap-0.5 p-0.5 bg-surface-subtle rounded-lg border border-border text-xs font-medium">
              <span className="px-2.5 py-1 rounded-md bg-surface text-foreground shadow-xs">
                Hutang
              </span>
              <Link
                href="/split-bill"
                className="px-2.5 py-1 rounded-md text-muted hover:text-foreground transition-colors"
              >
                Split
              </Link>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-4 md:px-6 py-5 space-y-5">
        {/* Navigation Tabs */}
        <div className="flex gap-1 p-1 bg-surface-subtle rounded-xl" role="tablist" aria-label="Tab Hutang">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "active"}
            onClick={() => setActiveTab("active")}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-sm font-medium transition-all cursor-pointer ${activeTab === "active"
              ? "bg-surface text-foreground shadow-sm ring-1 ring-border"
              : "text-muted hover:text-foreground"
              }`}
          >
            <Clock size={16} className="shrink-0 opacity-70" />
            Hutang Aktif
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "completed"}
            onClick={() => setActiveTab("completed")}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-sm font-medium transition-all cursor-pointer ${activeTab === "completed"
              ? "bg-surface text-foreground shadow-sm ring-1 ring-border"
              : "text-muted hover:text-foreground"
              }`}
          >
            <CheckCircle size={16} className="shrink-0 opacity-70" />
            Riwayat Lunas
          </button>
        </div>

        {/* Content list */}
        {loading ? (
          <HutangSkeleton />
        ) : displayedPeople.length === 0 ? (
          <Card>
            <EmptyState
              icon={<Receipt size={40} />}
              title={activeTab === "active" ? "Belum ada hutang aktif" : "Belum ada riwayat lunas"}
              description={
                activeTab === "active"
                  ? "Tambah nama orang terlebih dahulu untuk mulai mencatat hutang."
                  : "Hutang yang telah dilunasi akan tampil di tab ini."
              }
            />
          </Card>
        ) : (
          <div className="grid sm:grid-cols-2 gap-4">
            {displayedPeople.map((p) => {
              const displayAmount = activeTab === "active" ? p.totalActive : p.totalCompleted;
              const hasActiveDebts = p.activeDebts.length > 0;

              return (
                <Card
                  key={p.id}
                  padding={false}
                  className="hover:border-border-strong hover:shadow-md hover:shadow-emerald-50/10 transition-all duration-300 overflow-hidden flex flex-col justify-between"
                >
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedPerson(p)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelectedPerson(p);
                      }
                    }}
                    className="w-full text-left p-5 flex items-center justify-between min-h-[110px] cursor-pointer focus:outline-none select-none"
                  >
                    {/* Kiri: Nama & Jumlah Item Hutang */}
                    <div className="flex flex-col gap-2 min-w-0 pr-2 h-full justify-between">
                      <h3 className="text-base md:text-lg font-bold text-foreground truncate" title={p.name}>
                        {p.name}
                      </h3>
                      <div>
                        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${hasActiveDebts ? "bg-danger-soft text-danger" : "bg-primary-soft text-success"
                          }`}>
                          {hasActiveDebts ? `${p.activeDebts.length} hutang` : "Lunas"}
                        </span>
                      </div>
                    </div>

                    {/* Kanan: Total Hutang & Tombol Lunasi */}
                    <div className="flex flex-col items-end gap-2.5 shrink-0 text-right">
                      {activeTab === "active" && hasActiveDebts && (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSettleAll(p.id);
                          }}
                          className="flex items-center gap-1 text-xs py-1 px-2.5 h-8 mt-0.5"
                        >
                          <Check size={14} />
                          Lunasi Semua
                        </Button>
                      )}

                      <div className="flex flex-col items-end">
                        <span className="text-[9px] uppercase font-bold text-muted tracking-wider">
                          {activeTab === "active" ? "Total Hutang" : "Total Lunas"}
                        </span>
                        <p className={`text-base md:text-lg font-extrabold tabular-nums leading-none mt-1 ${activeTab === "active"
                            ? (hasActiveDebts ? "text-danger" : "text-muted")
                            : "text-success"
                          }`}>
                          {formatRupiah(displayAmount)}
                        </p>
                      </div>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal Tambah Orang */}
      <Modal isOpen={showAddPerson} onClose={() => setShowAddPerson(false)} title="Tambah Nama Orang">
        <form onSubmit={handleAddPerson} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-muted mb-1.5">
              Nama Lengkap/Panggilan
            </label>
            <input
              type="text"
              value={newPersonName}
              onChange={(e) => setNewPersonName(e.target.value)}
              placeholder="contoh: Jacob, Farhan"
              className="w-full px-3.5 py-2.5 text-sm bg-surface-subtle/60 border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-shadow"
              required
              autoFocus
            />
          </div>
          <Button type="submit" className="w-full" disabled={submittingPerson}>
            {submittingPerson ? "Menyimpan..." : "Simpan Nama"}
          </Button>
        </form>
      </Modal>

      {/* Modal Detail & Kelola Hutang Orang */}
      <Modal
        isOpen={!!selectedPerson}
        onClose={() => {
          setSelectedPerson(null);
          setEditingDebt(null);
          setDebtDesc("");
          setDebtAmount("");
        }}
        title={selectedPerson?.name ?? "Detail Hutang"}
      >
        {selectedDetails && (
          <div className="space-y-5">
            {/* Header info */}
            <div className="flex items-center justify-between p-4 bg-surface-subtle/60 rounded-2xl border border-border">
              <div>
                <p className="text-[10px] uppercase font-bold text-muted tracking-wider">
                  Total Hutang
                </p>
                <p className="text-xl font-extrabold text-danger tabular-nums">
                  {formatRupiah(selectedDetails.totalActive)}
                </p>
              </div>
            </div>

            {/* List of Debts */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-muted uppercase tracking-wider px-1">
                Daftar Catatan Hutang
              </h4>

              {selectedDetails.debts.length === 0 ? (
                <div className="text-center py-6 border border-dashed border-border rounded-2xl">
                  <p className="text-xs text-muted">Belum ada catatan hutang untuk orang ini.</p>
                </div>
              ) : (
                <div className="space-y-2 max-h-[200px] overflow-y-auto pr-1">
                  {selectedDetails.debts.map((debt) => (
                    <div
                      key={debt.id}
                      className={`flex items-center justify-between p-3.5 rounded-xl border transition-all duration-300 ${debt.is_paid
                        ? "bg-primary-soft/50 border-primary/20 opacity-75"
                        : "bg-surface border-border shadow-sm"
                        }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <button
                          type="button"
                          onClick={() => handleSettleItem(debt.id, debt.is_paid)}
                          className={`w-5 h-5 rounded-md border-2 flex items-center justify-center transition-colors cursor-pointer shrink-0 ${debt.is_paid
                            ? "bg-primary-soft0 border-emerald-500 text-white"
                            : "border-border-strong hover:border-emerald-500"
                            }`}
                          aria-label={debt.is_paid ? "Tandai belum lunas" : "Tandai sudah lunas"}
                        >
                          {debt.is_paid && <Check size={12} strokeWidth={3} />}
                        </button>

                        <div className="min-w-0">
                          <p className={`text-sm font-semibold text-foreground truncate leading-tight ${debt.is_paid ? "line-through text-muted" : ""
                            }`}>
                            {debt.description}
                          </p>
                          <p className="text-[10px] text-muted mt-0.5">
                            {format(new Date(debt.created_at), "d MMMM yyyy HH:mm", {
                              locale: localeId,
                            })}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <span className={`text-sm font-bold tabular-nums ${debt.is_paid ? "text-success line-through" : "text-danger"
                          }`}>
                          {formatRupiah(debt.amount)}
                        </span>

                        <button
                          type="button"
                          onClick={() => {
                            setEditingDebt(debt);
                            setDebtDesc(debt.description);
                            setDebtAmount(String(debt.amount));
                          }}
                          className="p-1 rounded-lg text-primary/50 hover:text-primary hover:bg-primary transition-colors cursor-pointer"
                          aria-label="Edit catatan"
                        >
                          <Edit2 size={13} />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteDebtEntry(debt.id)}
                          className="p-1 rounded-lg text-danger hover:text-dangertransition-colors cursor-pointer"
                          aria-label="Hapus catatan"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Add new Debt Form or Edit Form */}
            <form onSubmit={handleSaveDebtEntry} className="p-4 bg-surface-subtle/50 border border-border rounded-2xl space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-muted flex items-center gap-1.5">
                  {editingDebt ? "Edit Catatan Hutang" : "Tambah Nominal Hutang Baru"}
                </h4>
                {editingDebt && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingDebt(null);
                      setDebtDesc("");
                      setDebtAmount("");
                    }}
                    className="text-[10px] font-semibold text-muted hover:text-danger transition-colors"
                  >
                    Batal Edit
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-medium text-muted mb-1">
                    Detail Hutang
                  </label>
                  <input
                    type="text"
                    value={debtDesc}
                    onChange={(e) => setDebtDesc(e.target.value)}
                    placeholder="contoh: Beli kado, Makan"
                    className="w-full px-3 py-2 text-xs bg-surface border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-shadow"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-medium text-muted mb-1">
                    Nominal (ribu Rp)
                  </label>
                  <input
                    type="number"
                    value={debtAmount}
                    onChange={(e) => setDebtAmount(e.target.value)}
                    placeholder="contoh: 50 (= Rp50.000)"
                    min={1}
                    className="w-full px-3 py-2 text-xs bg-surface border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-shadow"
                    required
                  />
                </div>
              </div>
              <Button type="submit" size="sm" className="w-full" disabled={submittingDebt}>
                {submittingDebt
                  ? (editingDebt ? "Menyimpan..." : "Menambahkan...")
                  : (editingDebt ? "Simpan Perubahan" : "Tambah Catatan")}
              </Button>
            </form>

            <div className="border-t border-border pt-4 flex justify-between">
              <Button
                variant="danger"
                size="sm"
                className="w-full justify-center"
                onClick={() => handleDeletePerson(selectedDetails.id)}
              >
                <Trash2 size={14} />
                Hapus Nama dari MoneyLog
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Floating Action Button (FAB) on bottom-right */}
      <button
        type="button"
        onClick={() => setShowAddPerson(true)}
        className="fixed bottom-24 right-6 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-white shadow-lg shadow-primary/30 hover:bg-primary-dark hover:scale-105 active:scale-95 transition-all duration-300 cursor-pointer focus:outline-none"
        title="Tambah Orang"
      >
        <Plus size={24} strokeWidth={2.5} />
      </button>
    </>
  );
}
