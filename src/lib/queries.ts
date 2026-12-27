import { asc, eq } from "drizzle-orm";
import { getDb, isDatabaseConfigured } from "@/db";
import {
  ingredients,
  recipes,
  recipeItems,
  type IngredientRow,
  type RecipeRow,
} from "@/db/schema";
import { getFriendlyDbErrorMessage } from "./db-errors";
import { calculateRecipeHpp, type HppRecipeInput } from "./hpp";
import type { BaseUnit, IngredientCategory } from "./units";
import type {
  IngredientDTO,
  RecipeDTO,
  RecipeItemDTO,
  RecipeWithHppDTO,
} from "./types";

export function mapIngredientRow(row: IngredientRow): IngredientDTO {
  return {
    id: row.id,
    name: row.name,
    category: row.category as IngredientCategory,
    baseUnit: row.baseUnit as BaseUnit,
    packQtyBase: Number(row.packQtyBase),
    purchasePriceIdr: row.purchasePriceIdr,
    wastePct: Number(row.wastePct),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function mapRecipeRow(
  row: RecipeRow,
  items: RecipeItemDTO[]
): RecipeDTO {
  return {
    id: row.id,
    name: row.name,
    yieldPortions: row.yieldPortions,
    packagingCostIdr: row.packagingCostIdr,
    overheadPct: Number(row.overheadPct),
    targetFoodCostPct: Number(row.targetFoodCostPct),
    createdAt: row.createdAt.toISOString(),
    items,
  };
}

export function toHppRecipeInput(recipe: RecipeDTO): HppRecipeInput {
  return {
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
  };
}

export async function fetchIngredientsSafe(): Promise<{
  data: IngredientDTO[];
  error: string | null;
}> {
  if (!isDatabaseConfigured()) {
    return {
      data: [],
      error:
        "DATABASE_URL belum diatur. Salin .env.example menjadi .env, isi URL PostgreSQL, lalu jalankan npm run db:push && npm run db:seed.",
    };
  }

  try {
    const db = getDb();
    const rows = await db
      .select()
      .from(ingredients)
      .orderBy(asc(ingredients.name));
    return { data: rows.map(mapIngredientRow), error: null };
  } catch (error) {
    return {
      data: [],
      error: getFriendlyDbErrorMessage(
        error,
        "Gagal memuat daftar bahan baku dari database."
      ),
    };
  }
}

export async function fetchRecipesWithHppSafe(): Promise<{
  data: RecipeWithHppDTO[];
  error: string | null;
}> {
  if (!isDatabaseConfigured()) {
    return {
      data: [],
      error:
        "DATABASE_URL belum diatur. Salin .env.example menjadi .env, isi URL PostgreSQL, lalu jalankan npm run db:push && npm run db:seed.",
    };
  }

  try {
    const db = getDb();
    const [recipeRows, itemRows] = await Promise.all([
      db.select().from(recipes).orderBy(asc(recipes.name)),
      db
        .select({
          item: recipeItems,
          ingredient: ingredients,
        })
        .from(recipeItems)
        .innerJoin(ingredients, eq(recipeItems.ingredientId, ingredients.id))
        .orderBy(asc(ingredients.name)),
    ]);

    const itemsByRecipe = new Map<number, RecipeItemDTO[]>();
    for (const row of itemRows) {
      const list = itemsByRecipe.get(row.item.recipeId) ?? [];
      list.push({
        id: row.item.id,
        recipeId: row.item.recipeId,
        ingredientId: row.item.ingredientId,
        qtyBase: Number(row.item.qtyBase),
        ingredient: mapIngredientRow(row.ingredient),
      });
      itemsByRecipe.set(row.item.recipeId, list);
    }

    const mapped: RecipeWithHppDTO[] = recipeRows.map((recipeRow) => {
      const dto = mapRecipeRow(recipeRow, itemsByRecipe.get(recipeRow.id) ?? []);
      return {
        ...dto,
        hpp: calculateRecipeHpp(toHppRecipeInput(dto)),
      };
    });

    return { data: mapped, error: null };
  } catch (error) {
    return {
      data: [],
      error: getFriendlyDbErrorMessage(
        error,
        "Gagal memuat daftar resep dari database."
      ),
    };
  }
}

export async function fetchRecipeByIdSafe(id: number): Promise<{
  data: RecipeDTO | null;
  error: string | null;
}> {
  if (!Number.isInteger(id) || id <= 0) {
    return { data: null, error: "ID resep tidak valid." };
  }

  if (!isDatabaseConfigured()) {
    return {
      data: null,
      error:
        "DATABASE_URL belum diatur. Salin .env.example menjadi .env dan isi URL PostgreSQL.",
    };
  }

  try {
    const db = getDb();
    const [recipeRow] = await db
      .select()
      .from(recipes)
      .where(eq(recipes.id, id))
      .limit(1);

    if (!recipeRow) {
      return { data: null, error: null };
    }

    const itemRows = await db
      .select({
        item: recipeItems,
        ingredient: ingredients,
      })
      .from(recipeItems)
      .innerJoin(ingredients, eq(recipeItems.ingredientId, ingredients.id))
      .where(eq(recipeItems.recipeId, id))
      .orderBy(asc(ingredients.name));

    const items: RecipeItemDTO[] = itemRows.map((row) => ({
      id: row.item.id,
      recipeId: row.item.recipeId,
      ingredientId: row.item.ingredientId,
      qtyBase: Number(row.item.qtyBase),
      ingredient: mapIngredientRow(row.ingredient),
    }));

    return { data: mapRecipeRow(recipeRow, items), error: null };
  } catch (error) {
    return {
      data: null,
      error: getFriendlyDbErrorMessage(
        error,
        "Gagal memuat detail resep dari database."
      ),
    };
  }
}
