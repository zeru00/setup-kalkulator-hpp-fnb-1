import { z } from "zod";

export const ingredientCategorySchema = z.enum(["MASS", "VOLUME", "COUNT"]);
export const displayUnitSchema = z.enum([
  "g",
  "kg",
  "ml",
  "L",
  "pcs",
  "lusin",
]);

export const ingredientInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Nama bahan minimal 2 karakter.")
    .max(100, "Nama bahan maksimal 100 karakter."),
  category: ingredientCategorySchema,
  packQty: z.coerce
    .number({ invalid_type_error: "Isi kemasan harus berupa angka." })
    .finite("Isi kemasan tidak valid.")
    .positive("Isi kemasan harus lebih dari 0."),
  packUnit: displayUnitSchema,
  purchasePriceIdr: z.coerce
    .number({ invalid_type_error: "Harga beli harus berupa angka." })
    .finite("Harga beli tidak valid.")
    .int("Harga beli harus berupa Rupiah bulat.")
    .positive("Harga beli harus lebih dari Rp0."),
  wastePct: z.coerce
    .number({ invalid_type_error: "Waste % harus berupa angka." })
    .finite("Waste % tidak valid.")
    .min(0, "Waste % tidak boleh negatif.")
    .lt(100, "Waste % harus kurang dari 100%."),
});

export const recipeItemInputSchema = z.object({
  ingredientId: z.coerce
    .number()
    .int()
    .positive("Pilih bahan baku yang valid."),
  qtyBase: z.coerce
    .number({ invalid_type_error: "Takaran harus berupa angka." })
    .finite("Takaran tidak valid.")
    .positive("Takaran bahan harus lebih dari 0."),
  wastePct: z.coerce
    .number()
    .finite()
    .min(0, "Waste % tidak boleh negatif.")
    .lt(100, "Waste % harus kurang dari 100%.")
    .optional(),
});

export const recipeInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Nama resep minimal 2 karakter.")
    .max(100, "Nama resep maksimal 100 karakter."),
  yieldPortions: z.coerce
    .number({ invalid_type_error: "Jumlah porsi harus berupa angka." })
    .finite("Jumlah porsi tidak valid.")
    .int("Jumlah porsi harus berupa bilangan bulat.")
    .positive("Jumlah porsi harus lebih dari 0."),
  packagingCostIdr: z.coerce
    .number({ invalid_type_error: "Biaya kemasan harus berupa angka." })
    .finite("Biaya kemasan tidak valid.")
    .int("Biaya kemasan harus berupa Rupiah bulat.")
    .min(0, "Biaya kemasan tidak boleh negatif."),
  overheadPct: z.coerce
    .number({ invalid_type_error: "Overhead % harus berupa angka." })
    .finite("Overhead % tidak valid.")
    .min(0, "Overhead % tidak boleh negatif.")
    .max(500, "Overhead % maksimal 500%."),
  targetFoodCostPct: z.coerce
    .number({ invalid_type_error: "Target food cost % harus berupa angka." })
    .finite("Target food cost % tidak valid.")
    .positive("Target food cost % harus lebih dari 0%.")
    .max(100, "Target food cost % maksimal 100%."),
  items: z
    .array(recipeItemInputSchema)
    .min(1, "Tambahkan minimal 1 bahan baku ke dalam resep."),
  syncWasteToIngredient: z.boolean().optional().default(false),
});

export type IngredientInput = z.infer<typeof ingredientInputSchema>;
export type RecipeInput = z.infer<typeof recipeInputSchema>;
