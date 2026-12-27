import { sql } from "drizzle-orm";
import {
  check,
  integer,
  numeric,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const ingredientCategoryEnum = pgEnum("ingredient_category", [
  "MASS",
  "VOLUME",
  "COUNT",
]);

/**
 * Tabel bahan baku.
 * Semua jumlah dinormalisasi ke base unit:
 * - MASS   -> g
 * - VOLUME -> ml
 * - COUNT  -> pcs
 */
export const ingredients = pgTable(
  "ingredients",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull().unique(),
    category: ingredientCategoryEnum("category").notNull(),
    baseUnit: text("base_unit").notNull(),
    packQtyBase: numeric("pack_qty_base", { precision: 12, scale: 2 }).notNull(),
    purchasePriceIdr: integer("purchase_price_idr").notNull(),
    wastePct: numeric("waste_pct", { precision: 5, scale: 2 })
      .notNull()
      .default("0"),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check("ingredients_pack_qty_positive", sql`${table.packQtyBase} > 0`),
    check("ingredients_price_positive", sql`${table.purchasePriceIdr} > 0`),
    check(
      "ingredients_waste_range",
      sql`${table.wastePct} >= 0 AND ${table.wastePct} < 100`
    ),
  ]
);

/**
 * Tabel resep / menu F&B.
 * Catatan:
 * - packaging_cost_idr adalah biaya kemasan PER PORSI (cup/lid/sedotan/box).
 * - overhead_pct adalah persentase overhead (gas, listrik, air, operasional kecil) terhadap biaya bahan baku.
 */
export const recipes = pgTable(
  "recipes",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull().unique(),
    yieldPortions: integer("yield_portions").notNull(),
    packagingCostIdr: integer("packaging_cost_idr").notNull().default(0),
    overheadPct: numeric("overhead_pct", { precision: 5, scale: 2 })
      .notNull()
      .default("10"),
    targetFoodCostPct: numeric("target_food_cost_pct", {
      precision: 5,
      scale: 2,
    })
      .notNull()
      .default("35"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check("recipes_yield_positive", sql`${table.yieldPortions} > 0`),
    check("recipes_packaging_non_negative", sql`${table.packagingCostIdr} >= 0`),
    check("recipes_overhead_non_negative", sql`${table.overheadPct} >= 0`),
    check(
      "recipes_target_food_cost_range",
      sql`${table.targetFoodCostPct} > 0 AND ${table.targetFoodCostPct} <= 100`
    ),
  ]
);

/**
 * Tabel relasi bahan dalam resep (takaran bersih/netto dalam base unit).
 */
export const recipeItems = pgTable(
  "recipe_items",
  {
    id: serial("id").primaryKey(),
    recipeId: integer("recipe_id")
      .notNull()
      .references(() => recipes.id, { onDelete: "cascade" }),
    ingredientId: integer("ingredient_id")
      .notNull()
      .references(() => ingredients.id, { onDelete: "restrict" }),
    qtyBase: numeric("qty_base", { precision: 12, scale: 2 }).notNull(),
  },
  (table) => [
    check("recipe_items_qty_positive", sql`${table.qtyBase} > 0`),
    uniqueIndex("recipe_items_recipe_ingredient_unique").on(
      table.recipeId,
      table.ingredientId
    ),
  ]
);

export type IngredientRow = typeof ingredients.$inferSelect;
export type NewIngredientRow = typeof ingredients.$inferInsert;
export type RecipeRow = typeof recipes.$inferSelect;
export type NewRecipeRow = typeof recipes.$inferInsert;
export type RecipeItemRow = typeof recipeItems.$inferSelect;
export type NewRecipeItemRow = typeof recipeItems.$inferInsert;
