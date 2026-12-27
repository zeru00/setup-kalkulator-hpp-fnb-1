"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Package,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  CATEGORY_LABELS,
  convertToBaseUnit,
  getAllowedUnits,
  getBaseUnitForCategory,
  getPreferredDisplayUnit,
  type DisplayUnit,
  type IngredientCategory,
} from "@/lib/units";
import { formatIdr, formatNumber, formatPct, formatUnitPrice } from "@/lib/format";
import type { IngredientDTO } from "@/lib/types";

interface Props {
  initialIngredients: IngredientDTO[];
}

interface FormState {
  id: number | null;
  name: string;
  category: IngredientCategory;
  packQty: string;
  packUnit: DisplayUnit;
  purchasePriceIdr: string;
  wastePct: string;
}

const EMPTY_FORM: FormState = {
  id: null,
  name: "",
  category: "MASS",
  packQty: "1",
  packUnit: "kg",
  purchasePriceIdr: "",
  wastePct: "0",
};

export function IngredientsManager({ initialIngredients }: Props) {
  const router = useRouter();
  const [items, setItems] = useState<IngredientDTO[]>(initialIngredients);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<
    "ALL" | IngredientCategory
  >("ALL");
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      const matchCat =
        categoryFilter === "ALL" || item.category === categoryFilter;
      const matchSearch = !q || item.name.toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  }, [items, search, categoryFilter]);

  const conversionPreview = useMemo(() => {
    const qtyNum = Number(form.packQty);
    const priceNum = Number(form.purchasePriceIdr);
    const wasteNum = Number(form.wastePct || "0");
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) return null;

    try {
      const baseUnit = getBaseUnitForCategory(form.category);
      const packQtyBase = convertToBaseUnit(qtyNum, form.packUnit, form.category);
      const unitPrice =
        Number.isFinite(priceNum) && priceNum > 0
          ? priceNum / packQtyBase
          : null;
      const effectiveUnitPrice =
        unitPrice !== null && wasteNum >= 0 && wasteNum < 100
          ? unitPrice / (1 - wasteNum / 100)
          : null;
      return { baseUnit, packQtyBase, unitPrice, effectiveUnitPrice };
    } catch {
      return null;
    }
  }, [form.packQty, form.packUnit, form.category, form.purchasePriceIdr, form.wastePct]);

  function openCreate() {
    setForm(EMPTY_FORM);
    setErrorMsg(null);
    setSuccessMsg(null);
    setFormOpen(true);
  }

  function openEdit(item: IngredientDTO) {
    const preferred = getPreferredDisplayUnit(item.packQtyBase, item.category);
    setForm({
      id: item.id,
      name: item.name,
      category: item.category,
      packQty: String(preferred.amount),
      packUnit: preferred.unit,
      purchasePriceIdr: String(item.purchasePriceIdr),
      wastePct: String(item.wastePct),
    });
    setErrorMsg(null);
    setSuccessMsg(null);
    setFormOpen(true);
  }

  function handleCategoryChange(nextCategory: IngredientCategory) {
    const allowed = getAllowedUnits(nextCategory);
    setForm((prev) => ({
      ...prev,
      category: nextCategory,
      packUnit: allowed[allowed.length - 1]?.unit ?? allowed[0].unit,
    }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const payload = {
      name: form.name.trim(),
      category: form.category,
      packQty: Number(form.packQty),
      packUnit: form.packUnit,
      purchasePriceIdr: Number(form.purchasePriceIdr),
      wastePct: Number(form.wastePct || "0"),
    };

    if (!payload.name || payload.name.length < 2) {
      setErrorMsg("Nama bahan minimal 2 karakter.");
      return;
    }
    if (!Number.isFinite(payload.packQty) || payload.packQty <= 0) {
      setErrorMsg("Isi kemasan harus lebih dari 0.");
      return;
    }
    if (
      !Number.isFinite(payload.purchasePriceIdr) ||
      payload.purchasePriceIdr <= 0
    ) {
      setErrorMsg("Harga beli paket harus lebih dari Rp0.");
      return;
    }
    if (
      !Number.isFinite(payload.wastePct) ||
      payload.wastePct < 0 ||
      payload.wastePct >= 100
    ) {
      setErrorMsg("Waste % harus di antara 0% sampai kurang dari 100%.");
      return;
    }

    setSubmitting(true);
    try {
      const url = form.id
        ? `/api/ingredients/${form.id}`
        : "/api/ingredients";
      const method = form.id ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();

      if (!res.ok) {
        setErrorMsg(json.error ?? "Gagal menyimpan bahan baku.");
        return;
      }

      const saved = json.data as IngredientDTO;
      setItems((prev) => {
        const next = form.id
          ? prev.map((row) => (row.id === saved.id ? saved : row))
          : [...prev, saved];
        return next.sort((a, b) => a.name.localeCompare(b.name, "id"));
      });

      setSuccessMsg(
        form.id
          ? `Bahan "${saved.name}" berhasil diperbarui.`
          : `Bahan "${saved.name}" berhasil ditambahkan.`
      );
      setFormOpen(false);
      setForm(EMPTY_FORM);
      router.refresh();
    } catch {
      setErrorMsg("Gagal terhubung ke server. Coba lagi.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(item: IngredientDTO) {
    const confirmed = window.confirm(
      `Hapus bahan baku "${item.name}"? Tindakan ini tidak bisa dibatalkan.`
    );
    if (!confirmed) return;

    setErrorMsg(null);
    setSuccessMsg(null);
    setDeletingId(item.id);
    try {
      const res = await fetch(`/api/ingredients/${item.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error ?? "Gagal menghapus bahan baku.");
        return;
      }
      setItems((prev) => prev.filter((row) => row.id !== item.id));
      setSuccessMsg(`Bahan "${item.name}" berhasil dihapus.`);
      router.refresh();
    } catch {
      setErrorMsg("Gagal terhubung ke server. Coba lagi.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-5">
      {/* Feedback Alerts */}
      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 flex items-start justify-between gap-3">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-rose-500 hover:text-rose-800"
            aria-label="Tutup pesan error"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
      {successMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700" />
            {successMsg}
          </span>
          <button
            type="button"
            onClick={() => setSuccessMsg(null)}
            className="text-emerald-600 hover:text-emerald-900"
            aria-label="Tutup pesan sukses"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row gap-3 flex-1">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama bahan..."
              className="w-full pl-10 pr-4 py-2 rounded-xl bg-white border border-stone-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-900/20 focus:border-emerald-800"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(["ALL", "MASS", "VOLUME", "COUNT"] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                  categoryFilter === cat
                    ? "bg-stone-900 text-white"
                    : "bg-white border border-stone-200 text-stone-600 hover:bg-stone-50"
                }`}
              >
                {cat === "ALL" ? "Semua" : CATEGORY_LABELS[cat].split(" ")[0]}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-900 text-white text-sm font-semibold hover:bg-emerald-800 transition-colors shadow-sm"
        >
          <Plus className="w-4 h-4" />
          Tambah Bahan
        </button>
      </div>

      {/* Form Panel */}
      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl bg-white border border-emerald-200 shadow-sm p-5 md:p-6 space-y-5"
        >
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-stone-900">
                {form.id ? "Edit Bahan Baku" : "Tambah Bahan Baku Baru"}
              </h2>
              <p className="text-xs text-stone-500 mt-0.5">
                Masukkan harga &amp; ukuran kemasan pembelian. Sistem otomatis
                mengonversi ke base unit (g, ml, atau pcs).
              </p>
            </div>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="p-1.5 rounded-lg text-stone-400 hover:bg-stone-100 hover:text-stone-700"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="md:col-span-2 lg:col-span-1">
              <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                Nama Bahan
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="mis. Susu UHT Full Cream"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-900/20 focus:border-emerald-800"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                Kategori Satuan
              </label>
              <select
                value={form.category}
                onChange={(e) =>
                  handleCategoryChange(e.target.value as IngredientCategory)
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-900/20 focus:border-emerald-800"
              >
                <option value="MASS">Berat (kg / g → g)</option>
                <option value="VOLUME">Volume (L / ml → ml)</option>
                <option value="COUNT">Satuan (pcs / lusin → pcs)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                Isi per Kemasan
              </label>
              <div className="flex gap-2">
                <input
                  type="number"
                  step="any"
                  min="0.01"
                  required
                  value={form.packQty}
                  onChange={(e) =>
                    setForm({ ...form, packQty: e.target.value })
                  }
                  placeholder="1"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-900/20 focus:border-emerald-800"
                />
                <select
                  value={form.packUnit}
                  onChange={(e) =>
                    setForm({ ...form, packUnit: e.target.value as DisplayUnit })
                  }
                  className="w-28 px-2.5 py-2.5 rounded-xl border border-stone-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-900/20 focus:border-emerald-800"
                >
                  {getAllowedUnits(form.category).map((opt) => (
                    <option key={opt.unit} value={opt.unit}>
                      {opt.unit}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                Harga Beli 1 Kemasan (Rp)
              </label>
              <input
                type="number"
                min="1"
                step="1"
                required
                value={form.purchasePriceIdr}
                onChange={(e) =>
                  setForm({ ...form, purchasePriceIdr: e.target.value })
                }
                placeholder="mis. 20000"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-900/20 focus:border-emerald-800"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                Susut / Waste (%)
              </label>
              <input
                type="number"
                min="0"
                max="99.9"
                step="0.1"
                value={form.wastePct}
                onChange={(e) => setForm({ ...form, wastePct: e.target.value })}
                placeholder="0"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-900/20 focus:border-emerald-800"
              />
              <p className="text-[11px] text-stone-400 mt-1">
                Contoh: es batu 15%, sayur 12%, susu 0%.
              </p>
            </div>
          </div>

          {/* Live Conversion Preview */}
          {conversionPreview && (
            <div className="rounded-xl bg-stone-50 border border-stone-200 px-4 py-3 text-xs text-stone-700 flex flex-wrap gap-x-6 gap-y-1.5">
              <span>
                Konversi base unit:{" "}
                <strong className="text-stone-900 tabular-nums">
                  {formatNumber(conversionPreview.packQtyBase)}{" "}
                  {conversionPreview.baseUnit}
                </strong>
              </span>
              {conversionPreview.unitPrice !== null && (
                <span>
                  Harga dasar:{" "}
                  <strong className="text-stone-900 tabular-nums">
                    {formatUnitPrice(
                      conversionPreview.unitPrice,
                      conversionPreview.baseUnit
                    )}
                  </strong>
                </span>
              )}
              {conversionPreview.effectiveUnitPrice !== null &&
                Number(form.wastePct) > 0 && (
                  <span>
                    Harga efektif (setelah waste {form.wastePct}%):{" "}
                    <strong className="text-emerald-800 tabular-nums">
                      {formatUnitPrice(
                        conversionPreview.effectiveUnitPrice,
                        conversionPreview.baseUnit
                      )}
                    </strong>
                  </span>
                )}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 rounded-xl border border-stone-200 text-sm font-medium text-stone-700 hover:bg-stone-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-xl bg-emerald-900 text-white text-sm font-semibold hover:bg-emerald-800 disabled:opacity-50"
            >
              {submitting
                ? "Menyimpan..."
                : form.id
                ? "Simpan Perubahan"
                : "Tambah Bahan Baku"}
            </button>
          </div>
        </form>
      )}

      {/* Table */}
      <div className="rounded-2xl bg-white border border-stone-200 shadow-sm overflow-hidden">
        {filteredItems.length === 0 ? (
          <div className="p-12 text-center">
            <Package className="w-10 h-10 text-stone-300 mx-auto mb-3" />
            <p className="font-semibold text-stone-800">
              {items.length === 0
                ? "Belum ada bahan baku"
                : "Bahan baku tidak ditemukan"}
            </p>
            <p className="text-sm text-stone-500 mt-1">
              {items.length === 0
                ? "Klik tombol \"Tambah Bahan\" untuk mulai mengisi daftar bahan baku dapur."
                : "Coba ubah kata kunci pencarian atau filter kategori."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-stone-50 border-b border-stone-200 text-xs uppercase tracking-wider text-stone-500">
                <tr>
                  <th className="text-left py-3 px-4 font-semibold">Bahan</th>
                  <th className="text-left py-3 px-4 font-semibold">Kategori</th>
                  <th className="text-right py-3 px-4 font-semibold">
                    Isi Kemasan
                  </th>
                  <th className="text-right py-3 px-4 font-semibold">
                    Harga Paket
                  </th>
                  <th className="text-right py-3 px-4 font-semibold">Waste</th>
                  <th className="text-right py-3 px-4 font-semibold">
                    Harga / Unit
                  </th>
                  <th className="text-right py-3 px-4 font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {filteredItems.map((item) => {
                  const unitPrice = item.purchasePriceIdr / item.packQtyBase;
                  const effectivePrice = unitPrice / (1 - item.wastePct / 100);
                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-stone-50/80 transition-colors"
                    >
                      <td className="py-3.5 px-4 font-semibold text-stone-900">
                        {item.name}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-stone-100 text-stone-700">
                          {item.category}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right tabular-nums text-stone-700">
                        {formatNumber(item.packQtyBase)} {item.baseUnit}
                      </td>
                      <td className="py-3.5 px-4 text-right tabular-nums font-medium text-stone-900">
                        {formatIdr(item.purchasePriceIdr)}
                      </td>
                      <td className="py-3.5 px-4 text-right tabular-nums">
                        {item.wastePct > 0 ? (
                          <span className="text-amber-700 font-medium">
                            {formatPct(item.wastePct)}
                          </span>
                        ) : (
                          <span className="text-stone-400">0%</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right tabular-nums">
                        <p className="font-semibold text-emerald-900">
                          {formatUnitPrice(effectivePrice, item.baseUnit)}
                        </p>
                        {item.wastePct > 0 && (
                          <p className="text-[11px] text-stone-400">
                            dasar {formatUnitPrice(unitPrice, item.baseUnit)}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-stone-700 hover:bg-stone-100 mr-1"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === item.id}
                          onClick={() => handleDelete(item)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Hapus
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
