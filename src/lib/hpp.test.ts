import { describe, expect, it } from "vitest";
import {
  calculateRecipeHpp,
  HppValidationError,
  roundSellingPriceUp,
  simulateRecipePriceImpact,
  type HppRecipeInput,
} from "./hpp";
import { convertToBaseUnit } from "./units";
import { buildRecipesHppCsv } from "./csv";

const ES_KOPI_SUSU: HppRecipeInput = {
  recipeName: "Es Kopi Susu Gula Aren",
  yieldPortions: 1,
  packagingCostIdr: 1500,
  overheadPct: 10,
  targetFoodCostPct: 35,
  items: [
    {
      ingredientName: "Kopi Arabika",
      baseUnit: "g",
      qtyBase: 18,
      packQtyBase: 1000,
      purchasePriceIdr: 180000,
      wastePct: 5,
    },
    {
      ingredientName: "Susu UHT",
      baseUnit: "ml",
      qtyBase: 120,
      packQtyBase: 1000,
      purchasePriceIdr: 20000,
      wastePct: 0,
    },
    {
      ingredientName: "Gula Aren Cair",
      baseUnit: "ml",
      qtyBase: 25,
      packQtyBase: 1000,
      purchasePriceIdr: 45000,
      wastePct: 0,
    },
    {
      ingredientName: "Es Batu",
      baseUnit: "g",
      qtyBase: 150,
      packQtyBase: 1000,
      purchasePriceIdr: 5000,
      wastePct: 10,
    },
  ],
};

describe("calculateRecipeHpp", () => {
  it("menghitung HPP, overhead, kemasan, harga jual rekomendasi, dan laba kotor dengan akurat", () => {
    const result = calculateRecipeHpp(ES_KOPI_SUSU, { roundingStep: 1000 });

    // Perhitungan manual:
    // Kopi: 180.000 * 18 / (1000 * 0.95) = 3.410,53
    // Susu: 20.000 * 120 / 1000 = 2.400
    // Gula aren: 45.000 * 25 / 1000 = 1.125
    // Es batu: 5.000 * 150 / (1000 * 0.90) = 833,33
    // Total bahan baku = 7.768,86 -> Rp7.769
    expect(result.rawMaterialCostPerPortionIdr).toBe(7769);
    // Overhead 10% = 776,89 -> Rp777
    expect(result.overheadCostPerPortionIdr).toBe(777);
    expect(result.packagingCostPerPortionIdr).toBe(1500);
    expect(result.hppPerPortionIdr).toBe(10046);
    // 10.046 / 0.35 = 28.702,86 -> dibulatkan ke atas kelipatan 1.000 = Rp29.000
    expect(result.recommendedSellingPriceIdr).toBe(29000);
    expect(result.grossProfitPerPortionIdr).toBe(29000 - 10046);
    expect(result.actualFoodCostPct).toBeLessThanOrEqual(35);
    expect(result.isOverTargetFoodCost).toBe(false);
  });

  it("mendukung pembulatan kelipatan Rp500", () => {
    const result = calculateRecipeHpp(
      {
        recipeName: "Teh Manis",
        yieldPortions: 1,
        packagingCostIdr: 500,
        overheadPct: 0,
        targetFoodCostPct: 50,
        items: [
          {
            ingredientName: "Teh",
            baseUnit: "g",
            qtyBase: 10,
            packQtyBase: 100,
            purchasePriceIdr: 12000,
            wastePct: 0,
          },
        ],
      },
      { roundingStep: 500 }
    );

    // HPP = 1.200 + 500 = 1.700
    // Harga mentah = 1.700 / 0.5 = 3.400 -> ceil ke Rp500 = Rp3.500
    expect(result.hppPerPortionIdr).toBe(1700);
    expect(result.recommendedSellingPriceIdr).toBe(3500);
    expect(result.grossProfitPerPortionIdr).toBe(1800);
  });

  it("membagi total biaya bahan baku & overhead ke beberapa porsi batch dengan benar", () => {
    const result = calculateRecipeHpp({
      recipeName: "Adonan Pancake",
      yieldPortions: 4,
      packagingCostIdr: 1000, // per porsi
      overheadPct: 10,
      targetFoodCostPct: 30,
      items: [
        {
          ingredientName: "Tepung Terigu",
          baseUnit: "g",
          qtyBase: 400,
          packQtyBase: 1000,
          purchasePriceIdr: 15000,
          wastePct: 0,
        },
        {
          ingredientName: "Telur",
          baseUnit: "pcs",
          qtyBase: 2,
          packQtyBase: 10,
          purchasePriceIdr: 20000,
          wastePct: 0,
        },
      ],
    });

    // Total bahan = 6.000 + 4.000 = 10.000 (Rp2.500/porsi)
    // Overhead 10% = 1.000 (Rp250/porsi)
    // Kemasan = 1.000/porsi (Rp4.000 total batch)
    expect(result.rawMaterialCostTotalIdr).toBe(10000);
    expect(result.overheadCostTotalIdr).toBe(1000);
    expect(result.packagingCostTotalIdr).toBe(4000);
    expect(result.totalBatchCostIdr).toBe(15000);
    expect(result.hppPerPortionIdr).toBe(3750);
  });

  it("terhindar dari bug floating-point pada penjumlahan pecahan berulang", () => {
    const result = calculateRecipeHpp({
      yieldPortions: 1,
      packagingCostIdr: 0,
      overheadPct: 0,
      targetFoodCostPct: 50,
      items: [
        {
          ingredientName: "Bahan A",
          baseUnit: "g",
          qtyBase: 10,
          packQtyBase: 1000,
          purchasePriceIdr: 10000,
          wastePct: 0,
        },
        {
          ingredientName: "Bahan B",
          baseUnit: "g",
          qtyBase: 20,
          packQtyBase: 1000,
          purchasePriceIdr: 10000,
          wastePct: 0,
        },
      ],
    });

    // 100 + 200 = 300 tepat
    expect(result.rawMaterialCostTotalIdr).toBe(300);
    expect(result.hppPerPortionIdr).toBe(300);
    expect(result.recommendedSellingPriceIdr).toBe(1000);
  });

  it("menandai status melewati target jika sellingPriceOverride terlalu rendah", () => {
    const result = calculateRecipeHpp(ES_KOPI_SUSU, {
      sellingPriceOverrideIdr: 20000,
    });

    expect(result.evaluatedSellingPriceIdr).toBe(20000);
    expect(result.actualFoodCostPct).toBeCloseTo(50.23, 2);
    expect(result.isOverTargetFoodCost).toBe(true);
  });

  it("menghasilkan HPP Rp0 jika resep belum memiliki bahan dan kemasan Rp0", () => {
    const result = calculateRecipeHpp({
      yieldPortions: 1,
      packagingCostIdr: 0,
      overheadPct: 10,
      targetFoodCostPct: 35,
      items: [],
    });

    expect(result.hppPerPortionIdr).toBe(0);
    expect(result.recommendedSellingPriceIdr).toBe(0);
    expect(result.isOverTargetFoodCost).toBe(false);
  });

  it("menolak input tidak valid (yield <= 0, waste >= 100, harga <= 0, target > 100)", () => {
    expect(() =>
      calculateRecipeHpp({ ...ES_KOPI_SUSU, yieldPortions: 0 })
    ).toThrow(HppValidationError);

    expect(() =>
      calculateRecipeHpp({ ...ES_KOPI_SUSU, yieldPortions: 1.5 })
    ).toThrow(HppValidationError);

    expect(() =>
      calculateRecipeHpp({ ...ES_KOPI_SUSU, packagingCostIdr: -100 })
    ).toThrow(HppValidationError);

    expect(() =>
      calculateRecipeHpp({ ...ES_KOPI_SUSU, targetFoodCostPct: 0 })
    ).toThrow(HppValidationError);

    expect(() =>
      calculateRecipeHpp({ ...ES_KOPI_SUSU, targetFoodCostPct: 105 })
    ).toThrow(HppValidationError);

    expect(() =>
      calculateRecipeHpp({
        ...ES_KOPI_SUSU,
        items: [{ ...ES_KOPI_SUSU.items[0], wastePct: 100 }],
      })
    ).toThrow(HppValidationError);

    expect(() =>
      calculateRecipeHpp({
        ...ES_KOPI_SUSU,
        items: [{ ...ES_KOPI_SUSU.items[0], qtyBase: 0 }],
      })
    ).toThrow(HppValidationError);

    expect(() =>
      calculateRecipeHpp({
        ...ES_KOPI_SUSU,
        items: [{ ...ES_KOPI_SUSU.items[0], packQtyBase: -500 }],
      })
    ).toThrow(HppValidationError);

    expect(() =>
      calculateRecipeHpp({
        ...ES_KOPI_SUSU,
        items: [{ ...ES_KOPI_SUSU.items[0], purchasePriceIdr: 0 }],
      })
    ).toThrow(HppValidationError);
  });
});

describe("simulateRecipePriceImpact", () => {
  it("menunjukkan kenaikan HPP dan penurunan laba kotor tanpa mengubah data input asli", () => {
    const originalPrice = ES_KOPI_SUSU.items[0].purchasePriceIdr;
    const comparison = simulateRecipePriceImpact(ES_KOPI_SUSU, 25, 1000);

    // Data asli tetap utuh
    expect(ES_KOPI_SUSU.items[0].purchasePriceIdr).toBe(originalPrice);
    // HPP harus naik karena harga bahan +25%
    expect(comparison.hppDeltaIdr).toBeGreaterThan(0);
    expect(comparison.grossProfitDeltaAtBasePriceIdr).toBeLessThan(0);
    // Pada harga jual awal, food cost naik melewati target 35%
    expect(comparison.isOverTargetAtBasePrice).toBe(true);
    expect(comparison.simulated.recommendedSellingPriceIdr).toBeGreaterThan(
      comparison.baseline.recommendedSellingPriceIdr
    );
  });
});

describe("roundSellingPriceUp & convertToBaseUnit", () => {
  it("membulatkan harga ke atas ke kelipatan Rp500 atau Rp1.000", () => {
    expect(roundSellingPriceUp(10001, 1000)).toBe(11000);
    expect(roundSellingPriceUp(10000, 1000)).toBe(10000);
    expect(roundSellingPriceUp(10100, 500)).toBe(10500);
    expect(roundSellingPriceUp(10500, 500)).toBe(10500);
  });

  it("mengonversi unit dengan tepat tanpa floating-point glitch", () => {
    expect(convertToBaseUnit(1.15, "kg", "MASS")).toBe(1150);
    expect(convertToBaseUnit(2.5, "L", "VOLUME")).toBe(2500);
    expect(convertToBaseUnit(2, "lusin", "COUNT")).toBe(24);
    expect(() => convertToBaseUnit(1, "L", "MASS")).toThrow();
    expect(() => convertToBaseUnit(0, "g", "MASS")).toThrow();
  });
});

describe("buildRecipesHppCsv", () => {
  it("menghasilkan CSV valid dengan BOM UTF-8 dan mengamankan formula injection", () => {
    const hpp = calculateRecipeHpp(ES_KOPI_SUSU);
    const csv = buildRecipesHppCsv([{ name: "=SUM(A1)", hpp }]);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain("Nama Resep");
    expect(csv).toContain("'=SUM(A1)");
  });
});
