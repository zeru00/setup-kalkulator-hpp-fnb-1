import { NextResponse } from "next/server";
import { eq, inArray } from "drizzle-orm";
import { getDb, isDatabaseConfigured } from "@/db";
import { ingredients, recipes, recipeItems } from "@/db/schema";
import { getFriendlyDbErrorMessage } from "@/lib/db-errors";
import { fetchRecipesWithHppSafe } from "@/lib/queries";
import { recipeInputSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "DATABASE_URL belum diatur di file .env." },
      { status: 503 }
    );
  }

  const result = await fetchRecipesWithHppSafe();
  if (result.error) {
    return NextResponse.json({ error: result.error }, { status: 500 });
  }
  return NextResponse.json({ data: result.data });
}

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "DATABASE_URL belum diatur di file .env." },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Body request harus berupa JSON yang valid." },
      { status: 400 }
    );
  }

  const parsed = recipeInputSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return NextResponse.json(
      {
        error: firstIssue?.message ?? "Input resep tidak valid.",
        issues: parsed.error.flatten(),
      },
      { status: 400 }
    );
  }

  // Pastikan tidak ada ingredientId duplikat dalam 1 resep
  const uniqueIds = new Set<number>();
  for (const item of parsed.data.items) {
    if (uniqueIds.has(item.ingredientId)) {
      return NextResponse.json(
        {
          error:
            "Bahan baku tidak boleh dipilih dua kali dalam satu resep. Gabungkan takarannya pada satu baris.",
        },
        { status: 400 }
      );
    }
    uniqueIds.add(item.ingredientId);
  }

  try {
    const db = getDb();
    const idList = Array.from(uniqueIds);

    const existingIngredients = await db
      .select({ id: ingredients.id })
      .from(ingredients)
      .where(inArray(ingredients.id, idList));

    if (existingIngredients.length !== idList.length) {
      return NextResponse.json(
        {
          error:
            "Ada bahan baku yang tidak ditemukan di database. Muat ulang halaman lalu coba lagi.",
        },
        { status: 400 }
      );
    }

    const createdRecipeId = await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(recipes)
        .values({
          name: parsed.data.name,
          yieldPortions: parsed.data.yieldPortions,
          packagingCostIdr: parsed.data.packagingCostIdr,
          overheadPct: String(parsed.data.overheadPct),
          targetFoodCostPct: String(parsed.data.targetFoodCostPct),
        })
        .returning({ id: recipes.id });

      await tx.insert(recipeItems).values(
        parsed.data.items.map((item) => ({
          recipeId: created.id,
          ingredientId: item.ingredientId,
          qtyBase: String(item.qtyBase),
        }))
      );

      if (parsed.data.syncWasteToIngredient) {
        for (const item of parsed.data.items) {
          if (item.wastePct !== undefined) {
            await tx
              .update(ingredients)
              .set({
                wastePct: String(item.wastePct),
                updatedAt: new Date(),
              })
              .where(eq(ingredients.id, item.ingredientId));
          }
        }
      }

      return created.id;
    });

    return NextResponse.json({ data: { id: createdRecipeId } }, { status: 201 });
  } catch (error) {
    const message = getFriendlyDbErrorMessage(error);
    const isDuplicate = message.includes("sudah ada");
    return NextResponse.json(
      { error: message },
      { status: isDuplicate ? 409 : 500 }
    );
  }
}
