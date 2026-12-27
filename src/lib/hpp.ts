/**
 * Modul tunggal (single source of truth) untuk seluruh perhitungan HPP & simulasi harga jual F&B.
 *
 * Strategi menghindari bug floating-point JavaScript:
 * - Jumlah bahan (qtyBase, packQtyBase) diskalakan ×100 (mendukung hingga 2 desimal, mis. 2,5 g).
 * - Persentase (wastePct, overheadPct, targetFoodCostPct, priceIncreasePct) diskalakan ×100
 *   menjadi basis points (100% = 10.000 bps).
 * - Seluruh nilai uang antara dihitung memakai BigInt dalam satuan mikro-Rupiah (1 Rp = 1.000.000)
 *   dan baru dibulatkan ke Rupiah bulat pada hasil akhir.
 */

export type RoundingStep = 500 | 1000;

export interface HppItemInput {
  ingredientId?: number;
  ingredientName: string;
  baseUnit: string;
  /** Jumlah bersih (netto) yang dibutuhkan untuk 1 batch resep, dalam base unit (g/ml/pcs). */
  qtyBase: number;
  /** Isi bersih 1 kemasan pembelian, dalam base unit (g/ml/pcs). */
  packQtyBase: number;
  /** Harga beli 1 kemasan pembelian dalam Rupiah bulat. */
  purchasePriceIdr: number;
  /** Persentase susut/waste bahan (0 sampai < 100). */
  wastePct: number;
}

export interface HppRecipeInput {
  recipeName?: string;
  yieldPortions: number;
  /** Biaya kemasan PER PORSI dalam Rupiah bulat (cup, lid, sedotan, box, dll). */
  packagingCostIdr: number;
  /** Persentase biaya overhead terhadap total biaya bahan baku (>= 0). */
  overheadPct: number;
  /** Target food cost dalam persen (> 0 sampai <= 100). */
  targetFoodCostPct: number;
  items: HppItemInput[];
}

export interface HppOptions {
  /** Persentase simulasi kenaikan (atau penurunan) harga semua bahan baku. Default: 0. */
  priceIncreasePct?: number;
  /** Kelipatan pembulatan ke atas untuk harga jual rekomendasi. Default: 1000. */
  roundingStep?: RoundingStep;
  /** Jika diisi, food cost % dan laba kotor aktual akan dihitung terhadap harga jual ini. */
  sellingPriceOverrideIdr?: number;
}

export interface HppItemBreakdown {
  ingredientId?: number;
  ingredientName: string;
  baseUnit: string;
  qtyBase: number;
  /** Takaran kotor yang perlu dibeli/dipakai setelah memperhitungkan waste %. */
  grossQtyBase: number;
  wastePct: number;
  /** Harga per base unit (Rp) setelah simulasi kenaikan harga. */
  unitPriceIdr: number;
  /** Total biaya item dalam Rupiah bulat untuk 1 batch resep. */
  costTotalIdr: number;
  /** Biaya item per porsi dalam Rupiah bulat. */
  costPerPortionIdr: number;
  /** Porsi biaya item terhadap total biaya bahan baku (%). */
  costSharePct: number;
}

export interface HppResult {
  priceIncreasePct: number;
  roundingStep: RoundingStep;
  yieldPortions: number;
  targetFoodCostPct: number;
  overheadPct: number;
  items: HppItemBreakdown[];
  // Total 1 batch
  rawMaterialCostTotalIdr: number;
  overheadCostTotalIdr: number;
  packagingCostTotalIdr: number;
  totalBatchCostIdr: number;
  // Per porsi
  rawMaterialCostPerPortionIdr: number;
  overheadCostPerPortionIdr: number;
  packagingCostPerPortionIdr: number;
  hppPerPortionIdr: number;
  // Harga jual & margin
  rawRecommendedPriceIdr: number;
  recommendedSellingPriceIdr: number;
  /** Harga jual yang dipakai untuk menghitung food cost aktual (override atau rekomendasi). */
  evaluatedSellingPriceIdr: number;
  grossProfitPerPortionIdr: number;
  actualFoodCostPct: number;
  grossMarginPct: number;
  isOverTargetFoodCost: boolean;
}

export interface SimulationComparison {
  baseline: HppResult;
  simulated: HppResult;
  /** Selisih HPP per porsi (simulasi - baseline). */
  hppDeltaIdr: number;
  /** Selisih HPP dalam persen terhadap baseline. */
  hppDeltaPct: number;
  /** Selisih laba kotor jika tetap memakai harga jual awal. */
  grossProfitDeltaAtBasePriceIdr: number;
  /** Food cost % baru jika tetap memakai harga jual awal. */
  foodCostPctAtBasePrice: number;
  /** True jika pada harga jual awal, food cost % sudah melewati target. */
  isOverTargetAtBasePrice: boolean;
  /** Kenaikan harga jual rekomendasi yang diperlukan untuk menjaga target food cost %. */
  recommendedPriceDeltaIdr: number;
}

export class HppValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "HppValidationError";
  }
}

const QTY_SCALE = 100n; // 2 angka desimal
const PCT_SCALE = 100n; // basis points: 1% = 100 bps
const HUNDRED_PCT_BPS = 10_000n; // 100% = 10.000 bps
const MICRO_IDR = 1_000_000n; // 1 Rp = 1.000.000 mikro-Rp

/**
 * Pembagian BigInt dengan pembulatan setengah ke atas (half away from zero).
 */
function divRoundHalfUp(numerator: bigint, denominator: bigint): bigint {
  if (denominator <= 0n) {
    throw new HppValidationError("Pembagi tidak boleh bernilai 0 atau negatif.");
  }
  const isNegative = numerator < 0n;
  const absNum = isNegative ? -numerator : numerator;
  const quotient = (absNum + denominator / 2n) / denominator;
  return isNegative ? -quotient : quotient;
}

/**
 * Pembagian BigInt dengan pembulatan ke atas (ceiling) untuk nilai >= 0.
 */
function divCeil(numerator: bigint, denominator: bigint): bigint {
  if (numerator <= 0n) return 0n;
  return (numerator + denominator - 1n) / denominator;
}

function toScaledQty(value: number, fieldLabel: string): bigint {
  if (!Number.isFinite(value) || value <= 0) {
    throw new HppValidationError(`${fieldLabel} harus lebih dari 0.`);
  }
  return BigInt(Math.round(value * 100));
}

function toBps(pct: number): bigint {
  return BigInt(Math.round(pct * 100));
}

function microToIdr(micro: bigint): number {
  return Number(divRoundHalfUp(micro, MICRO_IDR));
}

function roundToTwoDecimals(value: number): number {
  return Math.round(value * 100) / 100;
}

function validateInput(
  recipe: HppRecipeInput,
  priceIncreasePct: number,
  roundingStep: RoundingStep
): void {
  if (!Number.isFinite(recipe.yieldPortions) || recipe.yieldPortions <= 0) {
    throw new HppValidationError("Jumlah porsi hasil harus lebih dari 0.");
  }
  if (!Number.isInteger(recipe.yieldPortions)) {
    throw new HppValidationError("Jumlah porsi hasil harus berupa bilangan bulat.");
  }
  if (!Number.isFinite(recipe.packagingCostIdr) || recipe.packagingCostIdr < 0) {
    throw new HppValidationError("Biaya kemasan tidak boleh negatif.");
  }
  if (
    !Number.isFinite(recipe.overheadPct) ||
    recipe.overheadPct < 0 ||
    recipe.overheadPct > 500
  ) {
    throw new HppValidationError(
      "Persentase overhead harus di antara 0% hingga 500%."
    );
  }
  if (
    !Number.isFinite(recipe.targetFoodCostPct) ||
    recipe.targetFoodCostPct <= 0 ||
    recipe.targetFoodCostPct > 100
  ) {
    throw new HppValidationError(
      "Target food cost % harus lebih dari 0% dan maksimal 100%."
    );
  }
  if (
    !Number.isFinite(priceIncreasePct) ||
    priceIncreasePct < -99 ||
    priceIncreasePct > 500
  ) {
    throw new HppValidationError(
      "Simulasi perubahan harga harus di antara -99% hingga +500%."
    );
  }
  if (roundingStep !== 500 && roundingStep !== 1000) {
    throw new HppValidationError(
      "Kelipatan pembulatan harga hanya boleh Rp500 atau Rp1.000."
    );
  }

  for (const item of recipe.items) {
    const label = item.ingredientName || "Bahan";
    if (!Number.isFinite(item.qtyBase) || item.qtyBase <= 0) {
      throw new HppValidationError(`Takaran "${label}" harus lebih dari 0.`);
    }
    if (!Number.isFinite(item.packQtyBase) || item.packQtyBase <= 0) {
      throw new HppValidationError(
        `Isi kemasan "${label}" harus lebih dari 0.`
      );
    }
    if (!Number.isFinite(item.purchasePriceIdr) || item.purchasePriceIdr <= 0) {
      throw new HppValidationError(
        `Harga beli "${label}" harus lebih dari 0.`
      );
    }
    if (
      !Number.isFinite(item.wastePct) ||
      item.wastePct < 0 ||
      item.wastePct >= 100
    ) {
      throw new HppValidationError(
        `Persentase susut/waste "${label}" harus di antara 0% dan kurang dari 100%.`
      );
    }
  }
}

/**
 * Membulatkan harga rekomendasi KE ATAS ke kelipatan Rp500 atau Rp1.000.
 * Pembulatan ke atas menjaga agar food cost % aktual tidak melampaui target.
 */
export function roundSellingPriceUp(
  priceIdr: number,
  step: RoundingStep = 1000
): number {
  if (!Number.isFinite(priceIdr) || priceIdr <= 0) return 0;
  const stepBig = BigInt(step);
  const priceBig = BigInt(Math.round(priceIdr));
  return Number(divCeil(priceBig, stepBig) * stepBig);
}

/**
 * Menghitung breakdown HPP lengkap untuk sebuah resep F&B.
 */
export function calculateRecipeHpp(
  recipe: HppRecipeInput,
  options: HppOptions = {}
): HppResult {
  const priceIncreasePct = options.priceIncreasePct ?? 0;
  const roundingStep: RoundingStep = options.roundingStep ?? 1000;

  validateInput(recipe, priceIncreasePct, roundingStep);

  const yieldBig = BigInt(recipe.yieldPortions);
  const packagingPerPortionBig = BigInt(Math.round(recipe.packagingCostIdr));
  const packagingPerPortionMicro = packagingPerPortionBig * MICRO_IDR;
  const overheadBps = toBps(recipe.overheadPct);
  const targetFoodCostBps = toBps(recipe.targetFoodCostPct);
  const priceMultiplierBps = HUNDRED_PCT_BPS + toBps(priceIncreasePct);

  // 1. Hitung biaya setiap bahan dalam mikro-Rupiah (exact integer math)
  const rawItems = recipe.items.map((item) => {
    const qtyScaled = toScaledQty(item.qtyBase, `Takaran "${item.ingredientName}"`);
    const packQtyScaled = toScaledQty(
      item.packQtyBase,
      `Isi kemasan "${item.ingredientName}"`
    );
    const priceBig = BigInt(Math.round(item.purchasePriceIdr));
    const wasteBps = toBps(item.wastePct);
    const usableYieldBps = HUNDRED_PCT_BPS - wasteBps; // pasti > 0 karena waste < 100

    // Jumlah kotor (netto / yield%) dalam skala ×100
    const grossQtyScaled = divRoundHalfUp(
      qtyScaled * HUNDRED_PCT_BPS,
      usableYieldBps
    );

    // Biaya item = hargaBeli * faktorHarga * (qtyNetto / isiKemasan) * (100% / yield%)
    const costTotalMicro = divRoundHalfUp(
      priceBig *
        priceMultiplierBps *
        qtyScaled *
        HUNDRED_PCT_BPS *
        MICRO_IDR,
      packQtyScaled * usableYieldBps * HUNDRED_PCT_BPS
    );

    const costPerPortionMicro = divRoundHalfUp(costTotalMicro, yieldBig);

    // Harga satuan efektif per base unit (dibulatkan 2 desimal untuk tampilan)
    const unitPriceScaled = divRoundHalfUp(
      priceBig * priceMultiplierBps * QTY_SCALE * 100n,
      packQtyScaled * HUNDRED_PCT_BPS
    );

    return {
      ingredientId: item.ingredientId,
      ingredientName: item.ingredientName,
      baseUnit: item.baseUnit,
      qtyBase: roundToTwoDecimals(item.qtyBase),
      grossQtyBase: Number(grossQtyScaled) / 100,
      wastePct: roundToTwoDecimals(item.wastePct),
      unitPriceIdr: Number(unitPriceScaled) / 100,
      costTotalMicro,
      costPerPortionMicro,
    };
  });

  // 2. Total bahan baku, overhead, dan kemasan
  const rawMaterialTotalMicro = rawItems.reduce(
    (sum, item) => sum + item.costTotalMicro,
    0n
  );

  const overheadTotalMicro = divRoundHalfUp(
    rawMaterialTotalMicro * overheadBps,
    HUNDRED_PCT_BPS
  );

  const packagingTotalMicro = packagingPerPortionMicro * yieldBig;
  void packagingTotalMicro;

  const rawMaterialPerPortionMicro = divRoundHalfUp(
    rawMaterialTotalMicro,
    yieldBig
  );
  const overheadPerPortionMicro = divRoundHalfUp(overheadTotalMicro, yieldBig);
  const hppPerPortionMicro =
    rawMaterialPerPortionMicro +
    overheadPerPortionMicro +
    packagingPerPortionMicro;

  // 3. Konversi ke Rupiah bulat yang konsisten
  const rawMaterialCostTotalIdr = microToIdr(rawMaterialTotalMicro);
  const overheadCostTotalIdr = microToIdr(overheadTotalMicro);
  const packagingCostTotalIdr = microToIdr(packagingTotalMicro);
  const totalBatchCostIdr =
    rawMaterialCostTotalIdr + overheadCostTotalIdr + packagingCostTotalIdr;

  const rawMaterialCostPerPortionIdr = microToIdr(rawMaterialPerPortionMicro);
  const overheadCostPerPortionIdr = microToIdr(overheadPerPortionMicro);
  const packagingCostPerPortionIdr = Number(packagingPerPortionBig);
  const hppPerPortionIdr =
    rawMaterialCostPerPortionIdr +
    overheadCostPerPortionIdr +
    packagingCostPerPortionIdr;

  // 4. Harga jual rekomendasi = HPP / (targetFoodCostPct / 100), dibulatkan ke atas
  const rawRecommendedPriceMicro =
    hppPerPortionMicro > 0n
      ? divRoundHalfUp(
          hppPerPortionMicro * HUNDRED_PCT_BPS,
          targetFoodCostBps
        )
      : 0n;
  const rawRecommendedPriceIdr = microToIdr(rawRecommendedPriceMicro);

  const stepBig = BigInt(roundingStep);
  const recommendedSellingPriceIdr =
    rawRecommendedPriceMicro > 0n
      ? Number(
          divCeil(divCeil(rawRecommendedPriceMicro, MICRO_IDR), stepBig) *
            stepBig
        )
      : 0;

  const evaluatedSellingPriceIdr =
    options.sellingPriceOverrideIdr !== undefined &&
    options.sellingPriceOverrideIdr > 0
      ? Math.round(options.sellingPriceOverrideIdr)
      : recommendedSellingPriceIdr;

  const grossProfitPerPortionIdr =
    evaluatedSellingPriceIdr > 0
      ? evaluatedSellingPriceIdr - hppPerPortionIdr
      : 0;

  const actualFoodCostPct =
    evaluatedSellingPriceIdr > 0
      ? Number(
          divRoundHalfUp(
            BigInt(hppPerPortionIdr) * HUNDRED_PCT_BPS,
            BigInt(evaluatedSellingPriceIdr)
          )
        ) / 100
      : 0;

  const grossMarginPct =
    evaluatedSellingPriceIdr > 0
      ? Number(
          divRoundHalfUp(
            BigInt(grossProfitPerPortionIdr) * HUNDRED_PCT_BPS,
            BigInt(evaluatedSellingPriceIdr)
          )
        ) / 100
      : 0;

  // Toleransi sangat kecil tidak diperlukan karena kita pakai integer bps
  const isOverTargetFoodCost =
    evaluatedSellingPriceIdr > 0 &&
    actualFoodCostPct > recipe.targetFoodCostPct;

  const items: HppItemBreakdown[] = rawItems.map((item) => {
    const costSharePct =
      rawMaterialTotalMicro > 0n
        ? Number(
            divRoundHalfUp(
              item.costTotalMicro * HUNDRED_PCT_BPS,
              rawMaterialTotalMicro
            )
          ) / 100
        : 0;

    return {
      ingredientId: item.ingredientId,
      ingredientName: item.ingredientName,
      baseUnit: item.baseUnit,
      qtyBase: item.qtyBase,
      grossQtyBase: item.grossQtyBase,
      wastePct: item.wastePct,
      unitPriceIdr: item.unitPriceIdr,
      costTotalIdr: microToIdr(item.costTotalMicro),
      costPerPortionIdr: microToIdr(item.costPerPortionMicro),
      costSharePct,
    };
  });

  // Suppress unused import-like notice for PCT_SCALE (kept for clarity)
  void PCT_SCALE;

  return {
    priceIncreasePct: roundToTwoDecimals(priceIncreasePct),
    roundingStep,
    yieldPortions: recipe.yieldPortions,
    targetFoodCostPct: roundToTwoDecimals(recipe.targetFoodCostPct),
    overheadPct: roundToTwoDecimals(recipe.overheadPct),
    items,
    rawMaterialCostTotalIdr,
    overheadCostTotalIdr,
    packagingCostTotalIdr,
    totalBatchCostIdr,
    rawMaterialCostPerPortionIdr,
    overheadCostPerPortionIdr,
    packagingCostPerPortionIdr,
    hppPerPortionIdr,
    rawRecommendedPriceIdr,
    recommendedSellingPriceIdr,
    evaluatedSellingPriceIdr,
    grossProfitPerPortionIdr,
    actualFoodCostPct,
    grossMarginPct,
    isOverTargetFoodCost,
  };
}

/**
 * Membandingkan HPP baseline (0%) dengan skenario simulasi kenaikan harga bahan (+X%)
 * tanpa mengubah data asli di database.
 */
export function simulateRecipePriceImpact(
  recipe: HppRecipeInput,
  priceIncreasePct: number,
  roundingStep: RoundingStep = 1000
): SimulationComparison {
  const baseline = calculateRecipeHpp(recipe, {
    priceIncreasePct: 0,
    roundingStep,
  });

  const simulated = calculateRecipeHpp(recipe, {
    priceIncreasePct,
    roundingStep,
    sellingPriceOverrideIdr: baseline.recommendedSellingPriceIdr,
  });

  const hppDeltaIdr = simulated.hppPerPortionIdr - baseline.hppPerPortionIdr;
  const hppDeltaPct =
    baseline.hppPerPortionIdr > 0
      ? Number(
          divRoundHalfUp(
            BigInt(hppDeltaIdr) * HUNDRED_PCT_BPS,
            BigInt(baseline.hppPerPortionIdr)
          )
        ) / 100
      : 0;

  const grossProfitDeltaAtBasePriceIdr =
    simulated.grossProfitPerPortionIdr - baseline.grossProfitPerPortionIdr;

  // Hitung ulang harga jual rekomendasi baru (tanpa override) untuk menjaga target food cost
  const simulatedWithNewPrice = calculateRecipeHpp(recipe, {
    priceIncreasePct,
    roundingStep,
  });

  return {
    baseline,
    simulated: {
      ...simulated,
      rawRecommendedPriceIdr: simulatedWithNewPrice.rawRecommendedPriceIdr,
      recommendedSellingPriceIdr:
        simulatedWithNewPrice.recommendedSellingPriceIdr,
    },
    hppDeltaIdr,
    hppDeltaPct,
    grossProfitDeltaAtBasePriceIdr,
    foodCostPctAtBasePrice: simulated.actualFoodCostPct,
    isOverTargetAtBasePrice: simulated.isOverTargetFoodCost,
    recommendedPriceDeltaIdr:
      simulatedWithNewPrice.recommendedSellingPriceIdr -
      baseline.recommendedSellingPriceIdr,
  };
}
