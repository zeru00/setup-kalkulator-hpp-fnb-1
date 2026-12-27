import { NextResponse } from "next/server";
import { buildRecipesHppCsv } from "@/lib/csv";
import {
  calculateRecipeHpp,
  simulateRecipePriceImpact,
  type RoundingStep,
} from "@/lib/hpp";
import { fetchRecipesWithHppSafe, toHppRecipeInput } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawPriceIncrease = Number(searchParams.get("priceIncreasePct") ?? "0");
  const priceIncreasePct = Number.isFinite(rawPriceIncrease)
    ? Math.max(-50, Math.min(200, rawPriceIncrease))
    : 0;

  const rawStep = Number(searchParams.get("roundingStep") ?? "1000");
  const roundingStep: RoundingStep = rawStep === 500 ? 500 : 1000;

  const result = await fetchRecipesWithHppSafe();
  if (result.error) {
    return NextResponse.json({ error: result.error }, { status: 500 });
  }

  const entries = result.data.map((recipe) => {
    const input = toHppRecipeInput(recipe);
    if (priceIncreasePct !== 0) {
      const comparison = simulateRecipePriceImpact(
        input,
        priceIncreasePct,
        roundingStep
      );
      return {
        name: recipe.name,
        hpp: comparison.simulated,
      };
    }
    return {
      name: recipe.name,
      hpp: calculateRecipeHpp(input, { roundingStep }),
    };
  });

  const csvContent = buildRecipesHppCsv(entries);
  const suffix =
    priceIncreasePct > 0
      ? `-simulasi-plus-${priceIncreasePct}pct`
      : priceIncreasePct < 0
      ? `-simulasi-minus-${Math.abs(priceIncreasePct)}pct`
      : "";
  const dateStamp = new Date().toISOString().slice(0, 10);
  const filename = `ringkasan-hpp-fnb-${dateStamp}${suffix}.csv`;

  return new NextResponse(csvContent, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
