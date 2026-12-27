"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChefHat,
  Download,
  Plus,
  RotateCcw,
  TrendingUp,
  Trash2,
} from "lucide-react";
import {
  simulateRecipePriceImpact,
  type RoundingStep,
} from "@/lib/hpp";
import {
  formatIdr,
  formatPct,
  formatSignedIdr,
} from "@/lib/format";
import type { RecipeDTO } from "@/lib/types";

interface Props {
  initialRecipes: RecipeDTO[];
}

const PRESET_HIKE = [0, 10, 25, 40];

export function RecipesOverview({ initialRecipes }: Props) {
  const router = useRouter();
  const [recipes, setRecipes] = useState<RecipeDTO[]>(initialRecipes);
  const [priceIncreasePct, setPriceIncreasePct] = useState<number>(0);
  const [roundingStep, setRoundingStep] = useState<RoundingStep>(1000);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const simulatedList = useMemo(() => {
    return recipes.map((recipe) => {
      const comparison = simulateRecipePriceImpact(
        {
          recipeName: recipe.name,
          yieldPortions: recipe.yieldPortions,
          packagingCostIdr: recipe.packagingCostIdr,
          overheadPct: recipe.overheadPct,
          targetFoodCostPct: recipe.targetFoodCostPct,
          items: recipe.items.map((item) => ({
            ingredientId: item.ingredientId,
            ingredientName: item.ingredient.name,
            baseUnit: item.ingredient.baseUnit,
            qtyBase: item.qtyBase,
            packQtyBase: item.ingredient.packQtyBase,
            purchasePriceIdr: item.ingredient.purchasePriceIdr,
            wastePct: item.ingredient.wastePct,
          })),
        },
        priceIncreasePct,
        roundingStep
      );
      return { recipe, comparison };
    });
  }, [recipes, priceIncreasePct, roundingStep]);

  const overTargetCount = simulatedList.filter(
    (row) => row.comparison.isOverTargetAtBasePrice
  ).length;

  async function handleDelete(recipe: RecipeDTO) {
    const confirmed = window.confirm(
      `Hapus resep "${recipe.name}"? Semua komposisi bahan di resep ini akan ikut terhapus.`
    );
    if (!confirmed) return;

    setErrorMsg(null);
    setDeletingId(recipe.id);
    try {
      const res = await fetch(`/api/recipes/${recipe.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error ?? "Gagal menghapus resep.");
        return;
      }
      setRecipes((prev) => prev.filter((r) => r.id !== recipe.id));
      router.refresh();
    } catch {
      setErrorMsg("Gagal terhubung ke server.");
    } finally {
      setDeletingId(null);
    }
  }

  const exportUrl = `/api/recipes/export?priceIncreasePct=${priceIncreasePct}&roundingStep=${roundingStep}`;

  return (
    <div className="space-y-6">
      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {errorMsg}
        </div>
      )}

      {/* Simulator Bar */}
      <section className="rounded-2xl bg-white border border-stone-200 shadow-sm p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-stone-900">
                Simulasi Kenaikan Harga Bahan Baku
              </h2>
              <p className="text-xs text-stone-500 mt-0.5">
                Geser persentase untuk melihat dampak ke HPP &amp; margin semua
                menu tanpa mengubah data asli di database.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={exportUrl}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-200 bg-white text-xs font-semibold text-stone-700 hover:bg-stone-50"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV {priceIncreasePct !== 0 ? `(${priceIncreasePct > 0 ? "+" : ""}${priceIncreasePct}%)` : ""}
            </a>
            <Link
              href="/recipes/new"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-900 text-white text-xs font-semibold hover:bg-emerald-800"
            >
              <Plus className="w-3.5 h-3.5" />
              Resep Baru
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center pt-1">
          <div className="lg:col-span-6 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-stone-600">
                Perubahan Harga Semua Bahan
              </span>
              <span
                className={`font-bold tabular-nums ${
                  priceIncreasePct > 0
                    ? "text-rose-700"
                    : priceIncreasePct < 0
                    ? "text-emerald-700"
                    : "text-stone-900"
                }`}
              >
                {priceIncreasePct > 0 ? `+${priceIncreasePct}%` : `${priceIncreasePct}%`}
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
            <div className="flex justify-between text-[10px] text-stone-400 tabular-nums">
              <span>-20%</span>
              <span>0% (Normal)</span>
              <span>+25%</span>
              <span>+50%</span>
              <span>+100%</span>
            </div>
          </div>

          <div className="lg:col-span-3 flex flex-wrap gap-1.5">
            {PRESET_HIKE.map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => setPriceIncreasePct(val)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold tabular-nums transition-colors ${
                  priceIncreasePct === val
                    ? "bg-emerald-900 text-white"
                    : "bg-stone-100 text-stone-700 hover:bg-stone-200"
                }`}
              >
                {val === 0 ? "Normal" : `+${val}%`}
              </button>
            ))}
            {priceIncreasePct !== 0 && (
              <button
                type="button"
                onClick={() => setPriceIncreasePct(0)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-stone-500 hover:text-stone-800 hover:bg-stone-100"
                title="Reset simulasi"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            )}
          </div>

          <div className="lg:col-span-3 flex items-center lg:justify-end gap-2">
            <span className="text-xs text-stone-500">Pembulatan:</span>
            {([500, 1000] as RoundingStep[]).map((step) => (
              <button
                key={step}
                type="button"
                onClick={() => setRoundingStep(step)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold tabular-nums ${
                  roundingStep === step
                    ? "bg-stone-900 text-white"
                    : "bg-stone-100 text-stone-600 hover:bg-stone-200"
                }`}
              >
                {formatIdr(step)}
              </button>
            ))}
          </div>
        </div>

        {priceIncreasePct !== 0 && recipes.length > 0 && (
          <div
            className={`rounded-xl px-4 py-2.5 text-xs flex items-center gap-2 border ${
              overTargetCount > 0
                ? "bg-rose-50 border-rose-200 text-rose-800"
                : "bg-emerald-50 border-emerald-200 text-emerald-900"
            }`}
          >
            {overTargetCount > 0 ? (
              <>
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  Jika harga bahan berubah{" "}
                  <strong>
                    {priceIncreasePct > 0
                      ? `+${priceIncreasePct}%`
                      : `${priceIncreasePct}%`}
                  </strong>{" "}
                  dan harga jual tetap,{" "}
                  <strong>{overTargetCount}</strong> dari {recipes.length} menu
                  melewati target food cost.
                </span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  Semua menu masih berada dalam batas target food cost pada
                  skenario ini.
                </span>
              </>
            )}
          </div>
        )}
      </section>

      {/* Recipes List */}
      <section className="rounded-2xl bg-white border border-stone-200 shadow-sm overflow-hidden">
        {simulatedList.length === 0 ? (
          <div className="p-12 text-center">
            <ChefHat className="w-10 h-10 text-stone-300 mx-auto mb-3" />
            <p className="font-semibold text-stone-800">Belum ada resep</p>
            <p className="text-sm text-stone-500 mt-1 mb-5">
              Buat resep pertama untuk menghitung HPP, harga jual rekomendasi,
              dan simulasi margin.
            </p>
            <Link
              href="/recipes/new"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-900 text-white text-sm font-semibold hover:bg-emerald-800"
            >
              <Plus className="w-4 h-4" />
              Buat Resep Baru
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-stone-50 border-b border-stone-200 text-xs uppercase tracking-wider text-stone-500">
                <tr>
                  <th className="text-left py-3 px-4 font-semibold">Menu</th>
                  <th className="text-right py-3 px-4 font-semibold">
                    HPP / Porsi
                  </th>
                  <th className="text-right py-3 px-4 font-semibold">
                    Harga Jual Awal
                  </th>
                  {priceIncreasePct !== 0 && (
                    <th className="text-right py-3 px-4 font-semibold">
                      Harga Baru
                    </th>
                  )}
                  <th className="text-right py-3 px-4 font-semibold">
                    Food Cost %
                  </th>
                  <th className="text-right py-3 px-4 font-semibold">
                    Laba Kotor
                  </th>
                  <th className="text-center py-3 px-4 font-semibold">
                    Status
                  </th>
                  <th className="text-right py-3 px-4 font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {simulatedList.map(({ recipe, comparison }) => {
                  const { baseline, simulated } = comparison;
                  return (
                    <tr
                      key={recipe.id}
                      className="hover:bg-stone-50/80 transition-colors"
                    >
                      <td className="py-3.5 px-4">
                        <Link
                          href={`/recipes/${recipe.id}`}
                          className="font-semibold text-stone-900 hover:text-emerald-900"
                        >
                          {recipe.name}
                        </Link>
                        <p className="text-xs text-stone-500 mt-0.5">
                          {recipe.items.length} bahan • {recipe.yieldPortions}{" "}
                          porsi • target {formatPct(recipe.targetFoodCostPct, 0)}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-right tabular-nums">
                        <p className="font-semibold text-stone-900">
                          {formatIdr(simulated.hppPerPortionIdr)}
                        </p>
                        {priceIncreasePct !== 0 && (
                          <p
                            className={`text-[11px] font-medium ${
                              comparison.hppDeltaIdr > 0
                                ? "text-rose-700"
                                : "text-emerald-700"
                            }`}
                          >
                            {formatSignedIdr(comparison.hppDeltaIdr)} (
                            {formatPct(comparison.hppDeltaPct)})
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right tabular-nums font-medium text-stone-800">
                        {formatIdr(baseline.recommendedSellingPriceIdr)}
                      </td>
                      {priceIncreasePct !== 0 && (
                        <td className="py-3.5 px-4 text-right tabular-nums">
                          <p className="font-semibold text-emerald-900">
                            {formatIdr(simulated.recommendedSellingPriceIdr)}
                          </p>
                          {comparison.recommendedPriceDeltaIdr !== 0 && (
                            <p className="text-[11px] text-stone-500">
                              {formatSignedIdr(
                                comparison.recommendedPriceDeltaIdr
                              )}
                            </p>
                          )}
                        </td>
                      )}
                      <td className="py-3.5 px-4 text-right tabular-nums">
                        <span
                          className={`font-semibold ${
                            comparison.isOverTargetAtBasePrice
                              ? "text-rose-700"
                              : "text-emerald-800"
                          }`}
                        >
                          {formatPct(comparison.foodCostPctAtBasePrice)}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right tabular-nums">
                        <p className="font-semibold text-stone-900">
                          {formatIdr(simulated.grossProfitPerPortionIdr)}
                        </p>
                        {priceIncreasePct !== 0 && (
                          <p
                            className={`text-[11px] ${
                              comparison.grossProfitDeltaAtBasePriceIdr < 0
                                ? "text-rose-700"
                                : "text-emerald-700"
                            }`}
                          >
                            {formatSignedIdr(
                              comparison.grossProfitDeltaAtBasePriceIdr
                            )}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        {comparison.isOverTargetAtBasePrice ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200 whitespace-nowrap">
                            <AlertTriangle className="w-3 h-3" />
                            Melewati
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 whitespace-nowrap">
                            <CheckCircle2 className="w-3 h-3" />
                            Aman
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <Link
                          href={`/recipes/${recipe.id}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-emerald-900 hover:bg-emerald-50 mr-1"
                        >
                          Detail
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                        <button
                          type="button"
                          disabled={deletingId === recipe.id}
                          onClick={() => handleDelete(recipe)}
                          className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                          title="Hapus resep"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
