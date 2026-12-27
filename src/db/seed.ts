import "dotenv/config";
import { eq } from "drizzle-orm";
import { getDb, isDatabaseConfigured } from "./index";
import { ingredients, recipes, recipeItems } from "./schema";
import type { IngredientCategory, BaseUnit } from "@/lib/units";

interface SeedIngredient {
  name: string;
  category: IngredientCategory;
  baseUnit: BaseUnit;
  packQtyBase: string;
  purchasePriceIdr: number;
  wastePct: string;
}

interface SeedRecipe {
  name: string;
  yieldPortions: number;
  packagingCostIdr: number;
  overheadPct: string;
  targetFoodCostPct: string;
  items: { ingredientName: string; qtyBase: string }[];
}

const SEED_INGREDIENTS: SeedIngredient[] = [
  {
    name: "Biji Kopi Arabika House Blend",
    category: "MASS",
    baseUnit: "g",
    packQtyBase: "1000",
    purchasePriceIdr: 185000,
    wastePct: "3",
  },
  {
    name: "Susu UHT Full Cream",
    category: "VOLUME",
    baseUnit: "ml",
    packQtyBase: "1000",
    purchasePriceIdr: 20000,
    wastePct: "0",
  },
  {
    name: "Gula Aren Cair",
    category: "VOLUME",
    baseUnit: "ml",
    packQtyBase: "1000",
    purchasePriceIdr: 45000,
    wastePct: "0",
  },
  {
    name: "Es Batu Kristal",
    category: "MASS",
    baseUnit: "g",
    packQtyBase: "5000",
    purchasePriceIdr: 12000,
    wastePct: "15",
  },
  {
    name: "Bubuk Matcha Jepang",
    category: "MASS",
    baseUnit: "g",
    packQtyBase: "250",
    purchasePriceIdr: 110000,
    wastePct: "2",
  },
  {
    name: "Sirup Vanila",
    category: "VOLUME",
    baseUnit: "ml",
    packQtyBase: "750",
    purchasePriceIdr: 65000,
    wastePct: "0",
  },
  {
    name: "Daun Teh Hitam",
    category: "MASS",
    baseUnit: "g",
    packQtyBase: "250",
    purchasePriceIdr: 25000,
    wastePct: "5",
  },
  {
    name: "Gula Pasir",
    category: "MASS",
    baseUnit: "g",
    packQtyBase: "1000",
    purchasePriceIdr: 18000,
    wastePct: "0",
  },
  {
    name: "Beras Putih Pulen",
    category: "MASS",
    baseUnit: "g",
    packQtyBase: "5000",
    purchasePriceIdr: 75000,
    wastePct: "0",
  },
  {
    name: "Dada Ayam Fillet",
    category: "MASS",
    baseUnit: "g",
    packQtyBase: "1000",
    purchasePriceIdr: 48000,
    wastePct: "8",
  },
  {
    name: "Telur Ayam Ras",
    category: "COUNT",
    baseUnit: "pcs",
    packQtyBase: "15",
    purchasePriceIdr: 30000,
    wastePct: "0",
  },
  {
    name: "Bawang Merah & Putih Halus",
    category: "MASS",
    baseUnit: "g",
    packQtyBase: "500",
    purchasePriceIdr: 28000,
    wastePct: "5",
  },
  {
    name: "Kecap Manis",
    category: "VOLUME",
    baseUnit: "ml",
    packQtyBase: "600",
    purchasePriceIdr: 22000,
    wastePct: "0",
  },
  {
    name: "Minyak Goreng",
    category: "VOLUME",
    baseUnit: "ml",
    packQtyBase: "1000",
    purchasePriceIdr: 18000,
    wastePct: "0",
  },
  {
    name: "Sayur Sawi Hijau",
    category: "MASS",
    baseUnit: "g",
    packQtyBase: "500",
    purchasePriceIdr: 9000,
    wastePct: "12",
  },
];

const SEED_RECIPES: SeedRecipe[] = [
  {
    name: "Es Kopi Susu Gula Aren",
    yieldPortions: 1,
    packagingCostIdr: 1500,
    overheadPct: "10",
    targetFoodCostPct: "35",
    items: [
      { ingredientName: "Biji Kopi Arabika House Blend", qtyBase: "18" },
      { ingredientName: "Susu UHT Full Cream", qtyBase: "120" },
      { ingredientName: "Gula Aren Cair", qtyBase: "25" },
      { ingredientName: "Es Batu Kristal", qtyBase: "150" },
    ],
  },
  {
    name: "Nasi Goreng Ayam Kampung",
    yieldPortions: 1,
    packagingCostIdr: 1800,
    overheadPct: "12",
    targetFoodCostPct: "38",
    items: [
      { ingredientName: "Beras Putih Pulen", qtyBase: "120" },
      { ingredientName: "Dada Ayam Fillet", qtyBase: "60" },
      { ingredientName: "Telur Ayam Ras", qtyBase: "1" },
      { ingredientName: "Bawang Merah & Putih Halus", qtyBase: "20" },
      { ingredientName: "Kecap Manis", qtyBase: "15" },
      { ingredientName: "Minyak Goreng", qtyBase: "20" },
      { ingredientName: "Sayur Sawi Hijau", qtyBase: "40" },
    ],
  },
  {
    name: "Matcha Latte Dingin",
    yieldPortions: 1,
    packagingCostIdr: 1500,
    overheadPct: "10",
    targetFoodCostPct: "32",
    items: [
      { ingredientName: "Bubuk Matcha Jepang", qtyBase: "5" },
      { ingredientName: "Susu UHT Full Cream", qtyBase: "150" },
      { ingredientName: "Gula Pasir", qtyBase: "12" },
      { ingredientName: "Es Batu Kristal", qtyBase: "150" },
    ],
  },
  {
    name: "Es Teh Vanila",
    yieldPortions: 1,
    packagingCostIdr: 1200,
    overheadPct: "8",
    targetFoodCostPct: "25",
    items: [
      { ingredientName: "Daun Teh Hitam", qtyBase: "6" },
      { ingredientName: "Sirup Vanila", qtyBase: "20" },
      { ingredientName: "Gula Pasir", qtyBase: "15" },
      { ingredientName: "Es Batu Kristal", qtyBase: "150" },
    ],
  },
];

async function seed() {
  if (!isDatabaseConfigured()) {
    console.error(
      "ERROR: DATABASE_URL belum diatur. Salin .env.example menjadi .env terlebih dahulu."
    );
    process.exit(1);
  }

  const db = getDb();
  console.log("Menjalankan seed bahan baku...");

  const ingredientIdByName = new Map<string, number>();

  for (const item of SEED_INGREDIENTS) {
    await db
      .insert(ingredients)
      .values(item)
      .onConflictDoNothing({ target: ingredients.name });

    const [row] = await db
      .select({ id: ingredients.id })
      .from(ingredients)
      .where(eq(ingredients.name, item.name))
      .limit(1);

    if (row) {
      ingredientIdByName.set(item.name, row.id);
    }
  }

  console.log(`Tersedia ${ingredientIdByName.size} bahan baku.`);
  console.log("Menjalankan seed resep...");

  for (const recipe of SEED_RECIPES) {
    await db
      .insert(recipes)
      .values({
        name: recipe.name,
        yieldPortions: recipe.yieldPortions,
        packagingCostIdr: recipe.packagingCostIdr,
        overheadPct: recipe.overheadPct,
        targetFoodCostPct: recipe.targetFoodCostPct,
      })
      .onConflictDoNothing({ target: recipes.name });

    const [recipeRow] = await db
      .select({ id: recipes.id })
      .from(recipes)
      .where(eq(recipes.name, recipe.name))
      .limit(1);

    if (!recipeRow) continue;

    for (const item of recipe.items) {
      const ingredientId = ingredientIdByName.get(item.ingredientName);
      if (!ingredientId) continue;

      await db
        .insert(recipeItems)
        .values({
          recipeId: recipeRow.id,
          ingredientId,
          qtyBase: item.qtyBase,
        })
        .onConflictDoNothing({
          target: [recipeItems.recipeId, recipeItems.ingredientId],
        });
    }
  }

  console.log("Seed selesai! Data contoh F&B Indonesia siap dipakai.");
  process.exit(0);
}

seed().catch((error) => {
  console.error("Gagal menjalankan seed:", error);
  process.exit(1);
});
