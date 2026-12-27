import { NextResponse } from "next/server";
import { eq, inArray } from "drizzle-orm";
import { getDb, isDatabaseConfigured } from "@/db";
import { ingredients, recipes, recipeItems } from "@/db/schema";
import { getFriendlyDbErrorMessage } from "@/lib/db-errors";
import { fetchRecipeByIdSafe } from "@/lib/queries";
import { recipeInputSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

function parseId(rawId: string): number | null {
  const id = Number(rawId);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id: rawId } = await context.params;
  const id = parseId(rawId);
  if (!id) {
    return NextResponse.json(
      { error: "ID resep tidak valid." },
      { status: 400 }
    );
  }

  const result = await fetchRecipeByIdSafe(id);
  if (result.error) {
    return NextResponse.json({ error: result.error }, { status: 500 });
  }
  if (!result.data) {
    return NextResponse.json(
      { error: "Resep tidak ditemukan." },
      { status: 404 }
    );
  }
  return NextResponse.json({ data: result.data });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id: rawId } = await context.params;
  const id = parseId(rawId);
  if (!id) {
    return NextResponse.json(
      { error: "ID resep tidak valid." },
      { status: 400 }
    );
  }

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

    const updated = await db.transaction(async (tx) => {
      const [recipeRow] = await tx
        .update(recipes)
        .set({
          name: parsed.data.name,
          yieldPortions: parsed.data.yieldPortions,
          packagingCostIdr: parsed.data.packagingCostIdr,
          overheadPct: String(parsed.data.overheadPct),
          targetFoodCostPct: String(parsed.data.targetFoodCostPct),
        })
        .where(eq(recipes.id, id))
        .returning({ id: recipes.id });

      if (!recipeRow) {
        return null;
      }

      await tx.delete(recipeItems).where(eq(recipeItems.recipeId, id));

      await tx.insert(recipeItems).values(
        parsed.data.items.map((item) => ({
          recipeId: id,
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

      return recipeRow.id;
    });

    if (!updated) {
      return NextResponse.json(
        { error: "Resep tidak ditemukan." },
        { status: 404 }
      );
    }

    return NextResponse.json({ data: { id: updated } });
  } catch (error) {
    const message = getFriendlyDbErrorMessage(error);
    const isDuplicate = message.includes("sudah ada");
    return NextResponse.json(
      { error: message },
      { status: isDuplicate ? 409 : 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id: rawId } = await context.params;
  const id = parseId(rawId);
  if (!id) {
    return NextResponse.json(
      { error: "ID resep tidak valid." },
      { status: 400 }
    );
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "DATABASE_URL belum diatur di file .env." },
      { status: 503 }
    );
  }

  try {
    const db = getDb();
    const [deleted] = await db
      .delete(recipes)
      .where(eq(recipes.id, id))
      .returning({ id: recipes.id });

    if (!deleted) {
      return NextResponse.json(
        { error: "Resep tidak ditemukan." },
        { status: 404 }
      );
    }

    return NextResponse.json({ deletedId: deleted.id });
  } catch (error) {
    return NextResponse.json(
      { error: getFriendlyDbErrorMessage(error) },
      { status: 500 }
    );
  }
}
