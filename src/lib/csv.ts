import type { HppResult } from "./hpp";

export interface RecipeCsvEntry {
  name: string;
  hpp: HppResult;
}

/**
 * Mengamankan sel CSV dari formula injection di Excel/Sheets
 * dan membungkus dengan tanda kutip bila mengandung koma, kutip, atau baris baru.
 */
function escapeCsvCell(value: string | number): string {
  let str = String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

/**
 * Menghasilkan file CSV ringkasan HPP resep dengan UTF-8 BOM
 * agar rapi langsung dibuka di Microsoft Excel maupun Google Sheets.
 */
export function buildRecipesHppCsv(entries: RecipeCsvEntry[]): string {
  const headers = [
    "Nama Resep",
    "Porsi Hasil",
    "Simulasi Perubahan Harga (%)",
    "Pembulatan Harga (Rp)",
    "Biaya Bahan Baku / Porsi (Rp)",
    "Biaya Overhead / Porsi (Rp)",
    "Biaya Kemasan / Porsi (Rp)",
    "HPP / Porsi (Rp)",
    "Target Food Cost (%)",
    "Harga Jual Dievaluasi (Rp)",
    "Harga Jual Rekomendasi Baru (Rp)",
    "Food Cost Aktual (%)",
    "Laba Kotor / Porsi (Rp)",
    "Margin Kotor (%)",
    "Status Target",
  ];

  const rows = entries.map(({ name, hpp }) => [
    name,
    hpp.yieldPortions,
    hpp.priceIncreasePct,
    hpp.roundingStep,
    hpp.rawMaterialCostPerPortionIdr,
    hpp.overheadCostPerPortionIdr,
    hpp.packagingCostPerPortionIdr,
    hpp.hppPerPortionIdr,
    hpp.targetFoodCostPct,
    hpp.evaluatedSellingPriceIdr,
    hpp.recommendedSellingPriceIdr,
    hpp.actualFoodCostPct,
    hpp.grossProfitPerPortionIdr,
    hpp.grossMarginPct,
    hpp.isOverTargetFoodCost ? "Melewati Target" : "Aman",
  ]);

  const lines = [headers, ...rows].map((row) =>
    row.map(escapeCsvCell).join(",")
  );

  return `\uFEFF${lines.join("\r\n")}\r\n`;
}
