"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  TrendingUp,
} from "lucide-react";
import {
  simulateRecipePriceImpact,
  type HppRecipeInput,
  type RoundingStep,
} from "@/lib/hpp";
import {
  formatIdr,
  formatNumber,
  formatPct,
  formatSignedIdr,
} from "@/lib/format";
import type { IngredientDTO, RecipeDTO } from "@/lib/types";

interface Props {
  ingredients: IngredientDTO[];
  initialRecipe?: RecipeDTO;
}

interface DraftItem {
  key: string;
  ingredientId: number;
  qtyBase: string;
  wastePct: string;
}

export function RecipeBuilder({ ingredients, initialRecipe }: Props) {
  const router = useRouter();
  const isEditing = Boolean(initialRecipe);

  const ingredientMap = useMemo(() => {
    const map = new Map<number, IngredientDTO>();
    for (const ing of ingredients) {
      map.set(ing.id, ing);
    }
    return map;
  }, [ingredients]);

  const [name, setName] = useState(initialRecipe?.name ?? "");
  const [yieldPortions, setYieldPortions] = useState(
    String(initialRecipe?.yieldPortions ?? 1)
  );
  const [packagingCostIdr, setPackagingCostIdr] = useState(
    String(initialRecipe?.packagingCostIdr ?? 1500)
  );
  const [overheadPct, setOverheadPct] = useState(
    String(initialRecipe?.overheadPct ?? 10)
  );
  const [targetFoodCostPct, setTargetFoodCostPct] = useState(
    String(initialRecipe?.targetFoodCostPct ?? 35)
  );

  const [draftItems, setDraftItems] = useState<DraftItem[]>(() => {
    if (initialRecipe && initialRecipe.items.length > 0) {
      return initialRecipe.items.map((item, idx) => ({
        key: `${item.ingredientId}-${idx}`,
        ingredientId: item.ingredientId,
        qtyBase: String(item.qtyBase),
        wastePct: String(item.ingredient.wastePct),
      }));
    }
    if (ingredients.length > 0) {
      return [
        {
          key: `new-0`,
          ingredientId: ingredients[0].id,
          qtyBase: "100",
          wastePct: String(ingredients[0].wastePct),
        },
      ];
    }
    return [];
  });

  const [syncWasteToIngredient, setSyncWasteToIngredient] = useState(false);
  const [priceIncreasePct, setPriceIncreasePct] = useState(0);
  const [roundingStep, setRoundingStep] = useState<RoundingStep>(1000);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const liveSimulation = useMemo(() => {
    const yieldNum = Number(yieldPortions);
    const packagingNum = Number(packagingCostIdr || "0");
    const overheadNum = Number(overheadPct || "0");
    const targetNum = Number(targetFoodCostPct);

    const validItems = draftItems
      .map((row) => {
        const ing = ingredientMap.get(row.ingredientId);
        const qty = Number(row.qtyBase);
        const waste = Number(row.wastePct || "0");
        if (!ing || !Number.isFinite(qty) || qty <= 0) return null;
        if (!Number.isFinite(waste) || waste < 0 || waste >= 100) return null;
        return {
          ingredientId: ing.id,
          ingredientName: ing.name,
          baseUnit: ing.baseUnit,
          qtyBase: qty,
          packQtyBase: ing.packQtyBase,
          purchasePriceIdr: ing.purchasePriceIdr,
          wastePct: waste,
        };
      })
      .filter((v): v is NonNullable<typeof v> => v !== null);

    const input: HppRecipeInput = {
      recipeName: name || "Resep Baru",
      yieldPortions: yieldNum,
      packagingCostIdr: packagingNum,
      overheadPct: overheadNum,
      targetFoodCostPct: targetNum,
      items: validItems,
    };

    try {
      const comparison = simulateRecipePriceImpact(
        input,
        priceIncreasePct,
        roundingStep
      );
      return { comparison, error: null };
    } catch (err) {
      return {
        comparison: null,
        error: err instanceof Error ? err.message : "Input tidak valid.",
      };
    }
  }, [
    name,
    yieldPortions,
    packagingCostIdr,
    overheadPct,
    targetFoodCostPct,
    draftItems,
    ingredientMap,
    priceIncreasePct,
    roundingStep,
  ]);

  function addItemRow() {
    const usedIds = new Set(draftItems.map((d) => d.ingredientId));
    const nextIngredient =
      ingredients.find((ing) => !usedIds.has(ing.id)) ?? ingredients[0];
    if (!nextIngredient) return;

    setDraftItems((prev) => [
      ...prev,
      {
        key: `row-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        ingredientId: nextIngredient.id,
        qtyBase: "50",
        wastePct: String(nextIngredient.wastePct),
      },
    ]);
  }

  function updateItem(key: string, patch: Partial<DraftItem>) {
    setDraftItems((prev) =>
      prev.map((row) => {
        if (row.key !== key) return row;
        if (patch.ingredientId !== undefined) {
          const nextIng = ingredientMap.get(patch.ingredientId);
          return {
            ...row,
            ...patch,
            wastePct: nextIng ? String(nextIng.wastePct) : row.wastePct,
          };
        }
        return { ...row, ...patch };
      })
    );
  }

  function removeItem(key: string) {
    setDraftItems((prev) => prev.filter((row) => row.key !== key));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (draftItems.length === 0) {
      setErrorMsg("Tambahkan minimal 1 bahan baku ke dalam resep.");
      return;
    }

    const usedIds = new Set<number>();
    for (const row of draftItems) {
      if (usedIds.has(row.ingredientId)) {
        setErrorMsg(
          "Ada bahan baku yang dipilih lebih dari sekali. Gabungkan takarannya pada satu baris."
        );
        return;
      }
      usedIds.add(row.ingredientId);
    }

    const payload = {
      name: name.trim(),
      yieldPortions: Number(yieldPortions),
      packagingCostIdr: Number(packagingCostIdr || "0"),
      overheadPct: Number(overheadPct || "0"),
      targetFoodCostPct: Number(targetFoodCostPct),
      syncWasteToIngredient,
      items: draftItems.map((row) => ({
        ingredientId: row.ingredientId,
        qtyBase: Number(row.qtyBase),
        wastePct: Number(row.wastePct || "0"),
      })),
    };

    setSaving(true);
    try {
      const url = isEditing
        ? `/api/recipes/${initialRecipe?.id}`
        : "/api/recipes";
      const method = isEditing ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();

      if (!res.ok) {
        setErrorMsg(json.error ?? "Gagal menyimpan resep.");
        return;
      }

      if (!isEditing) {
        router.push(`/recipes/${json.data.id}`);
        router.refresh();
      } else {
        setSuccessMsg("Perubahan resep berhasil disimpan.");
        router.refresh();
      }
    } catch {
      setErrorMsg("Gagal terhubung ke server.");
    } finally {
      setSaving(false);
    }
  }

  const comparison = liveSimulation.comparison;
  const activeHpp = comparison?.simulated;
  const baseline = comparison?.baseline;

  const costParts = useMemo(() => {
    if (!activeHpp || activeHpp.hppPerPortionIdr <= 0) {
      return { rawPct: 0, overheadPct: 0, packagingPct: 0 };
    }
    const total = activeHpp.hppPerPortionIdr;
    return {
      rawPct: (activeHpp.rawMaterialCostPerPortionIdr / total) * 100,
      overheadPct: (activeHpp.overheadCostPerPortionIdr / total) * 100,
      packagingPct: (activeHpp.packagingCostPerPortionIdr / total) * 100,
    };
  }, [activeHpp]);

  if (ingredients.length === 0) {
    return (
      <div className="rounded-2xl bg-white border border-stone-200 p-10 text-center space-y-3">
        <p className="font-semibold text-stone-900">
          Belum ada bahan baku tersedia
        </p>
        <p className="text-sm text-stone-500">
          Tambahkan bahan baku terlebih dahulu sebelum merakit resep.
        </p>
        <Link
          href="/ingredients"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-900 text-white text-sm font-semibold hover:bg-emerald-800"
        >
          Ke Halaman Bahan Baku
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/recipes"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-stone-600 hover:text-stone-900"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Daftar Resep
        </Link>

        <button
          type="submit"
          disabled={saving || Boolean(liveSimulation.error)}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-900 text-white text-sm font-semibold hover:bg-emerald-800 disabled:opacity-50 shadow-sm"
        >
          <Save className="w-4 h-4" />
          {saving
            ? "Menyimpan..."
            : isEditing
            ? "Simpan Perubahan"
            : "Simpan Resep"}
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {errorMsg}
        </div>
      )}
      {successMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700" />
          {successMsg}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Form Resep & Komposisi Bahan */}
        <div className="xl:col-span-7 space-y-6">
          <section className="rounded-2xl bg-white border border-stone-200 shadow-sm p-5 md:p-6 space-y-4">
            <h2 className="text-base font-bold text-stone-900">
              Informasi Resep
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                  Nama Resep / Menu
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="mis. Es Kopi Susu Gula Aren"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-900/20 focus:border-emerald-800"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                  Porsi Hasil (Yield Batch)
                </label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  required
                  value={yieldPortions}
                  onChange={(e) => setYieldPortions(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-900/20 focus:border-emerald-800"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                  Biaya Kemasan / Porsi (Rp)
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  required
                  value={packagingCostIdr}
                  onChange={(e) => setPackagingCostIdr(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-900/20 focus:border-emerald-800"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                  Overhead (% dari Bahan Baku)
                </label>
                <input
                  type="number"
                  min="0"
                  max="500"
                  step="0.5"
                  required
                  value={overheadPct}
                  onChange={(e) => setOverheadPct(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-900/20 focus:border-emerald-800"
                />
                <p className="text-[11px] text-stone-400 mt-1">
                  Gas, listrik, air, dan operasional kecil.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                  Target Food Cost (%)
                </label>
                <input
                  type="number"
                  min="1"
                  max="100"
                  step="0.5"
                  required
                  value={targetFoodCostPct}
                  onChange={(e) => setTargetFoodCostPct(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-900/20 focus:border-emerald-800"
                />
                <p className="text-[11px] text-stone-400 mt-1">
                  Umumnya F&amp;B: 25%–38%.
                </p>
              </div>
            </div>
          </section>

          <section className="rounded-2xl bg-white border border-stone-200 shadow-sm p-5 md:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-stone-900">
                  Komposisi Bahan Baku
                </h2>
                <p className="text-xs text-stone-500 mt-0.5">
                  Isi takaran bersih (netto) dalam base unit untuk 1 batch resep.
                </p>
              </div>
              <button
                type="button"
                onClick={addItemRow}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 text-emerald-900 border border-emerald-200 text-xs font-semibold hover:bg-emerald-100"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah Baris
              </button>
            </div>

            <div className="space-y-3">
              {draftItems.map((row) => {
                const ing = ingredientMap.get(row.ingredientId);
                const breakdown = activeHpp?.items.find(
                  (item) => item.ingredientId === row.ingredientId
                );

                return (
                  <div
                    key={row.key}
                    className="rounded-xl border border-stone-200 bg-stone-50/50 p-3.5 space-y-3"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                      <div className="sm:col-span-5">
                        <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                          Bahan Baku
                        </label>
                        <select
                          value={row.ingredientId}
                          onChange={(e) =>
                            updateItem(row.key, {
                              ingredientId: Number(e.target.value),
                            })
                          }
                          className="w-full px-3 py-2 rounded-lg border border-stone-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-900/20"
                        >
                          {ingredients.map((option) => (
                            <option key={option.id} value={option.id}>
                              {option.name} ({option.baseUnit})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="sm:col-span-3">
                        <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                          Takaran ({ing?.baseUnit ?? "unit"})
                        </label>
                        <input
                          type="number"
                          min="0.01"
                          step="any"
                          required
                          value={row.qtyBase}
                          onChange={(e) =>
                            updateItem(row.key, { qtyBase: e.target.value })
                          }
                          className="w-full px-3 py-2 rounded-lg border border-stone-200 bg-white text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-900/20"
                        />
                      </div>

                      <div className="sm:col-span-3">
                        <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                          Waste (%)
                        </label>
                        <input
                          type="number"
                          min="0"
                          max="99.9"
                          step="0.5"
                          value={row.wastePct}
                          onChange={(e) =>
                            updateItem(row.key, { wastePct: e.target.value })
                          }
                          className="w-full px-3 py-2 rounded-lg border border-stone-200 bg-white text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-900/20"
                        />
                      </div>

                      <div className="sm:col-span-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => removeItem(row.key)}
                          className="p-2 rounded-lg text-rose-600 hover:bg-rose-50"
                          title="Hapus bahan"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {breakdown && (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-500 border-t border-stone-200/70 pt-2">
                        <span>
                          Takaran kotor (dengan waste{" "}
                          {formatPct(breakdown.wastePct)}):{" "}
                          <strong className="text-stone-700 tabular-nums">
                            {formatNumber(breakdown.grossQtyBase)}{" "}
                            {breakdown.baseUnit}
                          </strong>
                        </span>
                        <span className="tabular-nums">
                          Biaya batch:{" "}
                          <strong className="text-emerald-900">
                            {formatIdr(breakdown.costTotalIdr)}
                          </strong>{" "}
                          ({formatPct(breakdown.costSharePct)})
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}

              {draftItems.length === 0 && (
                <p className="text-sm text-stone-500 text-center py-6 border border-dashed border-stone-300 rounded-xl">
                  Belum ada bahan dalam resep. Klik &quot;Tambah Baris&quot; di atas.
                </p>
              )}
            </div>

            <label className="flex items-start gap-2.5 pt-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={syncWasteToIngredient}
                onChange={(e) => setSyncWasteToIngredient(e.target.checked)}
                className="mt-0.5 rounded border-stone-300 accent-emerald-900"
              />
              <span className="text-xs text-stone-600">
                Ikut simpan perubahan <strong>Waste %</strong> di atas ke data
                master bahan baku (jika tidak dicentang, perubahan waste hanya
                dipakai untuk simulasi sementara di halaman ini).
              </span>
            </label>
          </section>
        </div>

        {/* Right: Sticky Live Calculator & Simulation */}
        <div className="xl:col-span-5 xl:sticky xl:top-6 space-y-5">
          <section className="rounded-2xl bg-white border border-stone-200 shadow-sm p-5 md:p-6 space-y-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-stone-900">
                Hasil Kalkulasi HPP
              </h2>
              <div className="flex items-center gap-1 bg-stone-100 rounded-lg p-0.5">
                {([500, 1000] as RoundingStep[]).map((step) => (
                  <button
                    key={step}
                    type="button"
                    onClick={() => setRoundingStep(step)}
                    className={`px-2 py-1 rounded-md text-[11px] font-semibold tabular-nums transition-colors ${
                      roundingStep === step
                        ? "bg-white text-stone-900 shadow-sm"
                        : "text-stone-500 hover:text-stone-800"
                    }`}
                  >
                    {formatIdr(step)}
                  </button>
                ))}
              </div>
            </div>

            {liveSimulation.error && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-800">
                {liveSimulation.error}
              </div>
            )}

            {activeHpp && baseline && comparison && (
              <>
                {/* Main KPI Highlight */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-stone-50 border border-stone-200 p-3.5">
                    <p className="text-[11px] font-semibold text-stone-500 uppercase tracking-wide">
                      HPP / Porsi
                    </p>
                    <p className="text-2xl font-bold text-stone-900 tabular-nums mt-1">
                      {formatIdr(activeHpp.hppPerPortionIdr)}
                    </p>
                    {priceIncreasePct !== 0 && (
                      <p
                        className={`text-[11px] font-semibold mt-1 tabular-nums ${
                          comparison.hppDeltaIdr > 0
                            ? "text-rose-700"
                            : "text-emerald-700"
                        }`}
                      >
                        {formatSignedIdr(comparison.hppDeltaIdr)} vs awal
                      </p>
                    )}
                  </div>

                  <div className="rounded-xl bg-emerald-900 text-white p-3.5">
                    <p className="text-[11px] font-semibold text-emerald-200 uppercase tracking-wide">
                      Harga Jual Rek.
                    </p>
                    <p className="text-2xl font-bold tabular-nums mt-1">
                      {formatIdr(activeHpp.recommendedSellingPriceIdr)}
                    </p>
                    <p className="text-[11px] text-emerald-200 mt-1 tabular-nums">
                      dibulatkan ke {formatIdr(roundingStep)}
                    </p>
                  </div>
                </div>

                {/* Status Badge */}
                <div
                  className={`rounded-xl border px-3.5 py-3 flex items-center justify-between gap-2 text-xs ${
                    activeHpp.isOverTargetFoodCost
                      ? "bg-rose-50 border-rose-200 text-rose-800"
                      : "bg-emerald-50 border-emerald-200 text-emerald-900"
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    {activeHpp.isOverTargetFoodCost ? (
                      <>
                        <AlertTriangle className="w-4 h-4" />
                        Food cost melewati target!
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        Food cost dalam target
                      </>
                    )}
                  </span>
                  <span className="font-bold tabular-nums">
                    {formatPct(activeHpp.actualFoodCostPct)} /{" "}
                    {formatPct(activeHpp.targetFoodCostPct, 0)}
                  </span>
                </div>

                {/* Stacked Cost Breakdown Bar */}
                <div className="space-y-2">
                  <div className="h-3 rounded-full overflow-hidden flex bg-stone-100">
                    <div
                      className="bg-emerald-800 transition-all"
                      style={{ width: `${costParts.rawPct}%` }}
                      title="Bahan baku"
                    />
                    <div
                      className="bg-amber-500 transition-all"
                      style={{ width: `${costParts.overheadPct}%` }}
                      title="Overhead"
                    />
                    <div
                      className="bg-stone-500 transition-all"
                      style={{ width: `${costParts.packagingPct}%` }}
                      title="Kemasan"
                    />
                  </div>
                  <div className="space-y-1.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-2 text-stone-600">
                        <span className="w-2.5 h-2.5 rounded-sm bg-emerald-800" />
                        Bahan baku / porsi
                      </span>
                      <span className="font-semibold text-stone-900 tabular-nums">
                        {formatIdr(activeHpp.rawMaterialCostPerPortionIdr)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-2 text-stone-600">
                        <span className="w-2.5 h-2.5 rounded-sm bg-amber-500" />
                        Overhead ({formatPct(activeHpp.overheadPct)})
                      </span>
                      <span className="font-semibold text-stone-900 tabular-nums">
                        {formatIdr(activeHpp.overheadCostPerPortionIdr)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-2 text-stone-600">
                        <span className="w-2.5 h-2.5 rounded-sm bg-stone-500" />
                        Kemasan / porsi
                      </span>
                      <span className="font-semibold text-stone-900 tabular-nums">
                        {formatIdr(activeHpp.packagingCostPerPortionIdr)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-stone-200">
                      <span className="font-semibold text-stone-800">
                        Laba kotor / porsi{" "}
                        {priceIncreasePct !== 0 && "(pada harga awal)"}
                      </span>
                      <span className="font-bold text-emerald-800 tabular-nums">
                        {formatIdr(activeHpp.grossProfitPerPortionIdr)} (
                        {formatPct(activeHpp.grossMarginPct)})
                      </span>
                    </div>
                  </div>
                </div>
              </>
            )}
          </section>

          {/* Price Increase Simulator Card */}
          <section className="rounded-2xl bg-white border border-stone-200 shadow-sm p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-amber-700" />
                <h3 className="text-sm font-bold text-stone-900">
                  Simulasi Kenaikan Harga
                </h3>
              </div>
              {priceIncreasePct !== 0 && (
                <button
                  type="button"
                  onClick={() => setPriceIncreasePct(0)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-stone-500 hover:text-stone-900"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset
                </button>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-stone-600">Asumsi harga bahan naik:</span>
                <span
                  className={`font-bold tabular-nums ${
                    priceIncreasePct > 0
                      ? "text-rose-700"
                      : priceIncreasePct < 0
                      ? "text-emerald-700"
                      : "text-stone-900"
                  }`}
                >
                  {priceIncreasePct > 0
                    ? `+${priceIncreasePct}%`
                    : `${priceIncreasePct}%`}
                </span>
              </div>
              <input
                type="range"
                min={-20}
                max={100}
                step={1}
                value={priceIncreasePct}
                onChange={(e) => setPriceIncreasePct(Number(e.target.value))}
                className="w-full cursor-pointer"
              />
              <div className="flex flex-wrap gap-1.5 pt-1">
                {[0, 10, 25, 50].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setPriceIncreasePct(val)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold tabular-nums ${
                      priceIncreasePct === val
                        ? "bg-emerald-900 text-white"
                        : "bg-stone-100 text-stone-700 hover:bg-stone-200"
                    }`}
                  >
                    {val === 0 ? "Normal" : `+${val}%`}
                  </button>
                ))}
              </div>
            </div>

            {priceIncreasePct !== 0 && comparison && baseline && activeHpp && (
              <div className="rounded-xl bg-stone-50 border border-stone-200 p-3.5 text-xs space-y-1.5">
                <p className="font-semibold text-stone-800 mb-1">
                  Dampak Tanpa Mengubah Data Asli
                </p>
                <div className="flex justify-between">
                  <span className="text-stone-600">HPP awal → simulasi</span>
                  <span className="font-semibold tabular-nums">
                    {formatIdr(baseline.hppPerPortionIdr)} →{" "}
                    {formatIdr(activeHpp.hppPerPortionIdr)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-600">Dampak laba kotor</span>
                  <span
                    className={`font-semibold tabular-nums ${
                      comparison.grossProfitDeltaAtBasePriceIdr < 0
                        ? "text-rose-700"
                        : "text-emerald-700"
                    }`}
                  >
                    {formatSignedIdr(comparison.grossProfitDeltaAtBasePriceIdr)}
                    /porsi
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-600">
                    Rekomendasi harga baru
                  </span>
                  <span className="font-bold text-emerald-900 tabular-nums">
                    {formatIdr(activeHpp.recommendedSellingPriceIdr)} (
                    {formatSignedIdr(comparison.recommendedPriceDeltaIdr)})
                  </span>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </form>
  );
}
