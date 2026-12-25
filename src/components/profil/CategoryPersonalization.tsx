"use client";

import { useCallback, useEffect, useState } from "react";
import { Tags, Trash2, Plus, Pencil, Check, X } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import {
  getCategories,
  addCategory,
  updateCategory,
  deleteCategory,
} from "@/lib/queries";
import { normalizeHexColor } from "@/lib/chartColors";
import type { Category } from "@/lib/types";
import { CategoryListSkeleton } from "@/components/ui/Skeleton";

const DEFAULT_ICON = "📦";
const DEFAULT_COLOR_HEX = "#1f53aa";

const COLOR_PRESETS = [
  "#1f53aa",
  "#3f84c8",
  "#2a397a",
  "#0d9488",
  "#d97706",
  "#dc2626",
  "#65a30d",
  "#ea580c",
  "#db2777",
  "#64748b",
];

export function CategoryPersonalization() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState("");
  const [iconInput, setIconInput] = useState("");
  const [colorHex, setColorHex] = useState(DEFAULT_COLOR_HEX);

  // Edit state for custom categories
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editIcon, setEditIcon] = useState("");
  const [editColor, setEditColor] = useState(DEFAULT_COLOR_HEX);
  const [updating, setUpdating] = useState(false);

  const confirm = useConfirm();
  const toast = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getCategories();
      setCategories(data);
    } catch {
      setCategories([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || saving) return;
    const icon = iconInput.trim() || DEFAULT_ICON;
    const color = normalizeHexColor(colorHex) ?? DEFAULT_COLOR_HEX;
    setSaving(true);
    try {
      await addCategory({ name: trimmed, icon, color });
      setName("");
      setIconInput("");
      setColorHex(DEFAULT_COLOR_HEX);
      toast.success(`Kategori "${trimmed}" ditambahkan.`);
      await load();
    } catch (err) {
      console.error(err);
      toast.error("Gagal menambah kategori. Periksa koneksi lalu coba lagi.");
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (cat: Category) => {
    setEditingId(cat.id);
    setEditName(cat.name);
    setEditIcon(cat.icon);
    setEditColor(normalizeHexColor(cat.color) ?? DEFAULT_COLOR_HEX);
  };

  const cancelEdit = () => {
    setEditingId(null);
  };

  const handleSaveEdit = async (cat: Category) => {
    const trimmed = editName.trim();
    if (!trimmed || updating) return;
    const icon = editIcon.trim() || DEFAULT_ICON;
    const color = normalizeHexColor(editColor) ?? DEFAULT_COLOR_HEX;
    setUpdating(true);
    try {
      await updateCategory(cat.id, { name: trimmed, icon, color });
      setEditingId(null);
      toast.success(`Kategori "${trimmed}" diperbarui.`);
      await load();
    } catch (err) {
      console.error(err);
      toast.error("Gagal memperbarui kategori.");
    } finally {
      setUpdating(false);
    }
  };

  const handleDelete = async (cat: Category) => {
    if (cat.is_default) return;
    const ok = await confirm({
      title: `Hapus kategori "${cat.name}"?`,
      description:
        "Jika kategori ini masih dipakai transaksi, sistem akan menolak penghapusan.",
      confirmLabel: "Hapus",
      cancelLabel: "Batal",
      variant: "danger",
    });
    if (!ok) return;
    try {
      await deleteCategory(cat.id);
      toast.success(`Kategori "${cat.name}" dihapus.`);
      await load();
    } catch (err) {
      console.error(err);
      toast.error(
        "Tidak bisa menghapus kategori ini. Pastikan tidak sedang dipakai transaksi."
      );
    }
  };

  if (loading) {
    return <CategoryListSkeleton />;
  }

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex items-start gap-3 mb-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
            <Tags size={18} />
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-foreground">
              Tambah kategori
            </h3>
            <p className="text-xs text-muted mt-0.5 leading-relaxed">
              Warna yang dipilih langsung dipakai pada grafik donat, grafik batang, dan daftar kategori.
            </p>
          </div>
        </div>

        <form onSubmit={handleAdd} className="space-y-4">
          <div>
            <label
              htmlFor="cat-name"
              className="block text-xs font-medium text-muted mb-1.5"
            >
              Nama kategori
            </label>
            <input
              id="cat-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Langganan app"
              maxLength={48}
              className="w-full rounded-xl border border-border bg-surface-subtle/50 px-3 py-2.5 text-sm text-foreground placeholder:text-muted-light focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-shadow"
            />
          </div>

          <div>
            <label
              htmlFor="cat-icon"
              className="block text-xs font-medium text-muted mb-1.5"
            >
              Ikon (opsional)
            </label>
            <input
              id="cat-icon"
              type="text"
              value={iconInput}
              onChange={(e) => setIconInput(e.target.value)}
              placeholder="Emoji atau simbol pendek (default 📦)"
              maxLength={32}
              className="w-full rounded-xl border border-border bg-surface-subtle/50 px-3 py-2.5 text-sm text-foreground placeholder:text-muted-light focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-shadow"
              autoComplete="off"
            />
          </div>

          <div>
            <span className="block text-xs font-medium text-muted mb-1.5">
              Warna di grafik
            </span>
            <div className="flex flex-wrap items-center gap-2 mb-2.5">
              {COLOR_PRESETS.map((preset) => {
                const selected = normalizeHexColor(colorHex) === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setColorHex(preset)}
                    className={`h-7 w-7 rounded-full transition-transform cursor-pointer ${
                      selected
                        ? "ring-2 ring-offset-2 ring-offset-surface ring-foreground scale-110"
                        : "hover:scale-105"
                    }`}
                    style={{ backgroundColor: preset }}
                    aria-label={`Pilih warna ${preset}`}
                  />
                );
              })}
            </div>
            <div className="flex items-center gap-2.5">
              <input
                type="color"
                value={normalizeHexColor(colorHex) ?? DEFAULT_COLOR_HEX}
                onChange={(e) => setColorHex(e.target.value)}
                className="h-10 w-12 cursor-pointer rounded-xl border border-border bg-surface p-1"
                aria-label="Pilih warna kustom"
              />
              <input
                id="cat-color-hex"
                type="text"
                value={colorHex}
                onChange={(e) => setColorHex(e.target.value)}
                placeholder="#1f53aa"
                spellCheck={false}
                className="flex-1 rounded-xl border border-border bg-surface-subtle/50 px-3 py-2 text-sm font-mono text-foreground focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none"
                autoComplete="off"
              />
            </div>
          </div>

          <Button
            type="submit"
            disabled={saving || !name.trim()}
            className="w-full sm:w-auto"
          >
            <Plus size={16} />
            {saving ? "Menyimpan..." : "Tambah kategori"}
          </Button>
        </form>
      </Card>

      <Card padding={false}>
        <div className="px-5 py-3.5 border-b border-border flex items-center justify-between">
          <div>
            <h4 className="text-sm font-semibold text-foreground">
              Daftar kategori
            </h4>
            <p className="text-[11px] text-muted mt-0.5">
              {categories.length} kategori · kategori buatan sendiri bisa diedit
            </p>
          </div>
        </div>
        <ul className="divide-y divide-border">
          {categories.map((cat) => {
            const isEditing = editingId === cat.id;
            const resolvedColor =
              normalizeHexColor(cat.color) ?? DEFAULT_COLOR_HEX;

            if (isEditing) {
              return (
                <li key={cat.id} className="p-4 space-y-3 bg-surface-subtle/40">
                  <div className="grid grid-cols-[1fr_76px] gap-2">
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      maxLength={48}
                      placeholder="Nama kategori"
                      className="rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground focus:border-primary outline-none"
                    />
                    <input
                      type="text"
                      value={editIcon}
                      onChange={(e) => setEditIcon(e.target.value)}
                      maxLength={32}
                      placeholder="📦"
                      className="rounded-xl border border-border bg-surface px-3 py-2 text-center text-sm text-foreground focus:border-primary outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={normalizeHexColor(editColor) ?? DEFAULT_COLOR_HEX}
                      onChange={(e) => setEditColor(e.target.value)}
                      className="h-9 w-11 cursor-pointer rounded-lg border border-border bg-surface p-0.5"
                      aria-label="Edit warna"
                    />
                    <input
                      type="text"
                      value={editColor}
                      onChange={(e) => setEditColor(e.target.value)}
                      spellCheck={false}
                      className="flex-1 rounded-xl border border-border bg-surface px-3 py-2 text-xs font-mono text-foreground focus:border-primary outline-none"
                    />
                    <Button
                      type="button"
                      size="sm"
                      disabled={updating || !editName.trim()}
                      onClick={() => void handleSaveEdit(cat)}
                    >
                      <Check size={14} />
                      Simpan
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={cancelEdit}
                      aria-label="Batal edit"
                    >
                      <X size={14} />
                    </Button>
                  </div>
                </li>
              );
            }

            return (
              <li
                key={cat.id}
                className="flex items-center gap-3 px-5 py-3.5"
              >
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-base ring-1 ring-black/5 dark:ring-white/10"
                  style={{ backgroundColor: `${resolvedColor}22` }}
                >
                  {cat.icon}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">
                      {cat.name}
                    </p>
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0 ring-1 ring-black/10"
                      style={{ backgroundColor: resolvedColor }}
                      title={resolvedColor}
                    />
                  </div>
                  {cat.is_default ? (
                    <span className="inline-block mt-0.5 text-[10px] font-medium uppercase tracking-wide text-primary bg-primary-soft px-1.5 py-0.5 rounded">
                      Bawaan
                    </span>
                  ) : (
                    <span className="text-[11px] font-mono text-muted">
                      {resolvedColor}
                    </span>
                  )}
                </div>
                {!cat.is_default && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEdit(cat)}
                      className="p-2 rounded-xl text-muted hover:text-foreground hover:bg-surface-subtle transition-colors cursor-pointer"
                      aria-label={`Edit ${cat.name}`}
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(cat)}
                      className="p-2 rounded-xl text-muted hover:text-danger hover:bg-danger-soft transition-colors cursor-pointer"
                      aria-label={`Hapus ${cat.name}`}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}
