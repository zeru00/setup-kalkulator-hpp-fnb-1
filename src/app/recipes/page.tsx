import { DbNoticeBanner } from "@/components/DbNoticeBanner";
import { RecipesOverview } from "@/components/RecipesOverview";
import { fetchRecipesWithHppSafe } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function RecipesPage() {
  const { data, error } = await fetchRecipesWithHppSafe();

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-800">
          Kalkulator &amp; Simulasi Harga
        </p>
        <h1 className="text-2xl md:text-3xl font-bold text-stone-900 tracking-tight mt-1">
          Daftar Resep &amp; HPP
        </h1>
        <p className="text-sm text-stone-500 mt-1">
          Pilih resep untuk mengedit takaran &amp; waste %, atau gunakan slider
          simulasi di bawah untuk menguji dampak kenaikan harga bahan baku.
        </p>
      </header>

      {error && <DbNoticeBanner message={error} />}

      <RecipesOverview initialRecipes={data} />
    </div>
  );
}
