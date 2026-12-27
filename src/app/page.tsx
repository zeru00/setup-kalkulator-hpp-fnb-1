import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChefHat,
  Download,
  Package,
  Percent,
  Plus,
} from "lucide-react";
import { DbNoticeBanner } from "@/components/DbNoticeBanner";
import { fetchIngredientsSafe, fetchRecipesWithHppSafe } from "@/lib/queries";
import { formatIdr, formatPct } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const [ingredientsRes, recipesRes] = await Promise.all([
    fetchIngredientsSafe(),
    fetchRecipesWithHppSafe(),
  ]);

  const dbError = ingredientsRes.error ?? recipesRes.error;
  const ingredients = ingredientsRes.data;
  const recipes = recipesRes.data;

  const avgFoodCostPct =
    recipes.length > 0
      ? recipes.reduce((sum, r) => sum + r.hpp.actualFoodCostPct, 0) /
        recipes.length
      : 0;

  const avgTargetPct =
    recipes.length > 0
      ? recipes.reduce((sum, r) => sum + r.targetFoodCostPct, 0) /
        recipes.length
      : 35;

  const overTargetRecipes = recipes.filter((r) => r.hpp.isOverTargetFoodCost);
  const isAvgOverTarget = recipes.length > 0 && avgFoodCostPct > avgTargetPct;

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-800">
            Ringkasan Usaha F&amp;B
          </p>
          <h1 className="text-2xl md:text-3xl font-bold text-stone-900 tracking-tight mt-1">
            Dashboard HPP &amp; Margin
          </h1>
          <p className="text-sm text-stone-500 mt-1">
            Pantau jumlah bahan, resep, serta rata-rata food cost menu Anda.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <a
            href="/api/recipes/export"
            download
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-stone-200 text-sm font-semibold text-stone-700 hover:bg-stone-50 transition-colors"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </a>
          <Link
            href="/recipes/new"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-900 text-white text-sm font-semibold hover:bg-emerald-800 transition-colors shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Resep Baru
          </Link>
        </div>
      </header>

      {dbError && <DbNoticeBanner message={dbError} />}

      {/* KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white border border-stone-200 shadow-sm p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-stone-500 uppercase tracking-wide">
              Jumlah Bahan
            </p>
            <div className="w-9 h-9 rounded-xl bg-stone-100 text-stone-700 flex items-center justify-center">
              <Package className="w-4 h-4" />
            </div>
          </div>
          <p className="text-3xl font-bold text-stone-900 tabular-nums mt-3">
            {ingredients.length}
          </p>
          <Link
            href="/ingredients"
            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 hover:underline mt-2"
          >
            Kelola bahan <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        <div className="rounded-2xl bg-white border border-stone-200 shadow-sm p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-stone-500 uppercase tracking-wide">
              Jumlah Resep
            </p>
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-800 flex items-center justify-center">
              <ChefHat className="w-4 h-4" />
            </div>
          </div>
          <p className="text-3xl font-bold text-stone-900 tabular-nums mt-3">
            {recipes.length}
          </p>
          <Link
            href="/recipes"
            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 hover:underline mt-2"
          >
            Lihat simulasi <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        <div
          className={`rounded-2xl border shadow-sm p-5 ${
            isAvgOverTarget
              ? "bg-rose-50 border-rose-200"
              : "bg-white border-stone-200"
          }`}
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-stone-500 uppercase tracking-wide">
              Rata-rata Food Cost
            </p>
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                isAvgOverTarget
                  ? "bg-rose-100 text-rose-700"
                  : "bg-emerald-50 text-emerald-800"
              }`}
            >
              <Percent className="w-4 h-4" />
            </div>
          </div>
          <p
            className={`text-3xl font-bold tabular-nums mt-3 ${
              isAvgOverTarget ? "text-rose-700" : "text-stone-900"
            }`}
          >
            {recipes.length > 0 ? formatPct(avgFoodCostPct) : "—"}
          </p>
          <p
            className={`text-xs mt-2 font-medium ${
              isAvgOverTarget ? "text-rose-700" : "text-stone-500"
            }`}
          >
            {recipes.length === 0
              ? "Belum ada data resep"
              : isAvgOverTarget
              ? `Melewati rata-rata target (${formatPct(avgTargetPct)})`
              : `Di bawah rata-rata target (${formatPct(avgTargetPct)})`}
          </p>
        </div>

        <div
          className={`rounded-2xl border shadow-sm p-5 ${
            overTargetRecipes.length > 0
              ? "bg-amber-50 border-amber-200"
              : "bg-white border-stone-200"
          }`}
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-stone-500 uppercase tracking-wide">
              Peringatan Target
            </p>
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                overTargetRecipes.length > 0
                  ? "bg-amber-100 text-amber-700"
                  : "bg-emerald-50 text-emerald-800"
              }`}
            >
              {overTargetRecipes.length > 0 ? (
                <AlertTriangle className="w-4 h-4" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
            </div>
          </div>
          <p
            className={`text-3xl font-bold tabular-nums mt-3 ${
              overTargetRecipes.length > 0 ? "text-amber-800" : "text-stone-900"
            }`}
          >
            {overTargetRecipes.length}
          </p>
          <p className="text-xs text-stone-600 mt-2">
            {overTargetRecipes.length > 0
              ? "Menu melewati target food cost"
              : "Semua menu dalam batas target"}
          </p>
        </div>
      </section>

      {/* Recipes Summary Table */}
      <section className="rounded-2xl bg-white border border-stone-200 shadow-sm overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-stone-200">
          <div>
            <h2 className="text-base font-bold text-stone-900">
              Ringkasan HPP Resep
            </h2>
            <p className="text-xs text-stone-500 mt-0.5">
              Harga jual rekomendasi dibulatkan ke atas kelipatan Rp1.000.
            </p>
          </div>
          <Link
            href="/recipes"
            className="text-xs font-semibold text-emerald-900 hover:underline inline-flex items-center gap-1"
          >
            Buka Simulasi Harga
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {recipes.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <ChefHat className="w-10 h-10 text-stone-300 mx-auto" />
            <p className="font-semibold text-stone-800">
              Belum ada resep tersimpan
            </p>
            <p className="text-sm text-stone-500 max-w-md mx-auto">
              Jalankan seed data contoh (Es Kopi Susu Gula Aren, Nasi Goreng,
              dll.) atau buat resep baru melalui halaman Resep &amp; HPP.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-stone-50 border-b border-stone-200 text-xs uppercase tracking-wider text-stone-500">
                <tr>
                  <th className="text-left py-3 px-5 font-semibold">Menu</th>
                  <th className="text-right py-3 px-4 font-semibold">
                    HPP / Porsi
                  </th>
                  <th className="text-right py-3 px-4 font-semibold">
                    Harga Rek.
                  </th>
                  <th className="text-right py-3 px-4 font-semibold">
                    Laba Kotor
                  </th>
                  <th className="text-right py-3 px-4 font-semibold">
                    Food Cost %
                  </th>
                  <th className="text-center py-3 px-5 font-semibold">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {recipes.map((recipe) => (
                  <tr
                    key={recipe.id}
                    className="hover:bg-stone-50/80 transition-colors"
                  >
                    <td className="py-3.5 px-5">
                      <Link
                        href={`/recipes/${recipe.id}`}
                        className="font-semibold text-stone-900 hover:text-emerald-900"
                      >
                        {recipe.name}
                      </Link>
                      <p className="text-xs text-stone-500 mt-0.5">
                        {recipe.items.length} bahan • target{" "}
                        {formatPct(recipe.targetFoodCostPct, 0)}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-right tabular-nums font-medium text-stone-800">
                      {formatIdr(recipe.hpp.hppPerPortionIdr)}
                    </td>
                    <td className="py-3.5 px-4 text-right tabular-nums font-semibold text-emerald-900">
                      {formatIdr(recipe.hpp.recommendedSellingPriceIdr)}
                    </td>
                    <td className="py-3.5 px-4 text-right tabular-nums text-stone-800">
                      {formatIdr(recipe.hpp.grossProfitPerPortionIdr)}
                    </td>
                    <td className="py-3.5 px-4 text-right tabular-nums font-semibold">
                      <span
                        className={
                          recipe.hpp.isOverTargetFoodCost
                            ? "text-rose-700"
                            : "text-emerald-800"
                        }
                      >
                        {formatPct(recipe.hpp.actualFoodCostPct)}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-center">
                      {recipe.hpp.isOverTargetFoodCost ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                          <AlertTriangle className="w-3 h-3" />
                          Melewati
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3" />
                          Aman
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
