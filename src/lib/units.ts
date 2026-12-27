export type IngredientCategory = "MASS" | "VOLUME" | "COUNT";
export type BaseUnit = "g" | "ml" | "pcs";
export type DisplayUnit = "g" | "kg" | "ml" | "L" | "pcs" | "lusin";

export interface UnitOption {
  unit: DisplayUnit;
  label: string;
  multiplierToBase: number;
}

export const CATEGORY_LABELS: Record<IngredientCategory, string> = {
  MASS: "Berat (Massa)",
  VOLUME: "Volume (Cairan)",
  COUNT: "Satuan (Buah/Pcs)",
};

export const BASE_UNIT_BY_CATEGORY: Record<IngredientCategory, BaseUnit> = {
  MASS: "g",
  VOLUME: "ml",
  COUNT: "pcs",
};

export const UNIT_OPTIONS_BY_CATEGORY: Record<
  IngredientCategory,
  UnitOption[]
> = {
  MASS: [
    { unit: "g", label: "gram (g)", multiplierToBase: 1 },
    { unit: "kg", label: "kilogram (kg)", multiplierToBase: 1000 },
  ],
  VOLUME: [
    { unit: "ml", label: "mililiter (ml)", multiplierToBase: 1 },
    { unit: "L", label: "liter (L)", multiplierToBase: 1000 },
  ],
  COUNT: [
    { unit: "pcs", label: "pcs / buah", multiplierToBase: 1 },
    { unit: "lusin", label: "lusin (12 pcs)", multiplierToBase: 12 },
  ],
};

export const UNIT_MULTIPLIER: Record<DisplayUnit, number> = {
  g: 1,
  kg: 1000,
  ml: 1,
  L: 1000,
  pcs: 1,
  lusin: 12,
};

export function getBaseUnitForCategory(category: IngredientCategory): BaseUnit {
  return BASE_UNIT_BY_CATEGORY[category];
}

export function getAllowedUnits(category: IngredientCategory): UnitOption[] {
  return UNIT_OPTIONS_BY_CATEGORY[category];
}

/**
 * Konversi jumlah dari satuan input (misal kg, L, lusin) ke base unit (g, ml, pcs).
 * Menggunakan pembulatan ke 2 angka desimal (skala integer * 100) agar bebas bug floating-point
 * seperti 1.15 * 1000 = 1149.9999999999998.
 */
export function convertToBaseUnit(
  amount: number,
  unit: DisplayUnit,
  category?: IngredientCategory
): number {
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error("Jumlah harus berupa angka lebih dari 0.");
  }

  if (category) {
    const allowed = UNIT_OPTIONS_BY_CATEGORY[category].some(
      (option) => option.unit === unit
    );
    if (!allowed) {
      throw new Error(
        `Satuan "${unit}" tidak cocok untuk kategori ${CATEGORY_LABELS[category]}.`
      );
    }
  }

  const multiplier = UNIT_MULTIPLIER[unit];
  // Skala ke per-seratusan (2 desimal) menggunakan integer
  const scaledAmount = Math.round(amount * 100);
  const scaledBase = scaledAmount * multiplier;
  return scaledBase / 100;
}

/**
 * Memilih satuan tampilan yang paling ramah pengguna untuk form edit.
 */
export function getPreferredDisplayUnit(
  qtyBase: number,
  category: IngredientCategory
): { amount: number; unit: DisplayUnit } {
  if (category === "MASS" && qtyBase >= 1000 && qtyBase % 100 === 0) {
    return { amount: Math.round((qtyBase / 1000) * 100) / 100, unit: "kg" };
  }
  if (category === "VOLUME" && qtyBase >= 1000 && qtyBase % 100 === 0) {
    return { amount: Math.round((qtyBase / 1000) * 100) / 100, unit: "L" };
  }
  if (category === "COUNT" && qtyBase >= 12 && qtyBase % 12 === 0) {
    return { amount: qtyBase / 12, unit: "lusin" };
  }
  return { amount: qtyBase, unit: getBaseUnitForCategory(category) };
}
