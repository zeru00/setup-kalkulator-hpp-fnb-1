import { DbNoticeBanner } from "@/components/DbNoticeBanner";
import { IngredientsManager } from "@/components/IngredientsManager";
import { fetchIngredientsSafe } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function IngredientsPage() {
  const { data, error } = await fetchIngredientsSafe();

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-800">
          Master Data Dapur
        </p>
        <h1 className="text-2xl md:text-3xl font-bold text-stone-900 tracking-tight mt-1">
          Bahan Baku
        </h1>
        <p className="text-sm text-stone-500 mt-1">
          Input harga beli paket dalam satuan mudah (kg/g, L/ml, pcs/lusin).
          Semua jumlah otomatis dinormalisasi ke base unit untuk mencegah selisih
          perhitungan.
        </p>
      </header>

      {error && <DbNoticeBanner message={error} />}

      <IngredientsManager initialIngredients={data} />
    </div>
  );
}
