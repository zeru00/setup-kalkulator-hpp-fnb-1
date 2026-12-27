import { DbNoticeBanner } from "@/components/DbNoticeBanner";
import { RecipeBuilder } from "@/components/RecipeBuilder";
import { fetchIngredientsSafe } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function NewRecipePage() {
  const { data: ingredients, error } = await fetchIngredientsSafe();

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-800">
          Builder Resep
        </p>
        <h1 className="text-2xl md:text-3xl font-bold text-stone-900 tracking-tight mt-1">
          Buat Resep Baru
        </h1>
        <p className="text-sm text-stone-500 mt-1">
          Pilih bahan baku, atur takaran &amp; waste %, lalu lihat perhitungan
          HPP serta harga jual rekomendasi secara langsung.
        </p>
      </header>

      {error && <DbNoticeBanner message={error} />}

      <RecipeBuilder ingredients={ingredients} />
    </div>
  );
}
