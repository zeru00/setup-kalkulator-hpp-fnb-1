import Link from "next/link";
import { notFound } from "next/navigation";
import { DbNoticeBanner } from "@/components/DbNoticeBanner";
import { RecipeBuilder } from "@/components/RecipeBuilder";
import { fetchIngredientsSafe, fetchRecipeByIdSafe } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function RecipeDetailPage(context: {
  params: Promise<{ id: string }>;
}) {
  const { id: rawId } = await context.params;
  const id = Number(rawId);

  if (!Number.isInteger(id) || id <= 0) {
    notFound();
  }

  const [recipeRes, ingredientsRes] = await Promise.all([
    fetchRecipeByIdSafe(id),
    fetchIngredientsSafe(),
  ]);

  const dbError = recipeRes.error ?? ingredientsRes.error;

  if (!dbError && !recipeRes.data) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-800">
          Detail &amp; Edit Resep
        </p>
        <h1 className="text-2xl md:text-3xl font-bold text-stone-900 tracking-tight mt-1">
          {recipeRes.data?.name ?? "Detail Resep"}
        </h1>
        <p className="text-sm text-stone-500 mt-1">
          Sesuaikan takaran, waste %, biaya kemasan, overhead, atau uji simulasi
          kenaikan harga bahan baku di panel kanan.
        </p>
      </header>

      {dbError ? (
        <>
          <DbNoticeBanner message={dbError} />
          <Link
            href="/recipes"
            className="text-sm font-semibold text-emerald-900 hover:underline"
          >
            ← Kembali ke Daftar Resep
          </Link>
        </>
      ) : (
        recipeRes.data && (
          <RecipeBuilder
            ingredients={ingredientsRes.data}
            initialRecipe={recipeRes.data}
          />
        )
      )}
    </div>
  );
}
