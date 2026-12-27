import type { IngredientCategory, BaseUnit } from "./units";
import type { HppResult } from "./hpp";

export interface IngredientDTO {
  id: number;
  name: string;
  category: IngredientCategory;
  baseUnit: BaseUnit;
  packQtyBase: number;
  purchasePriceIdr: number;
  wastePct: number;
  updatedAt: string;
}

export interface RecipeItemDTO {
  id: number;
  recipeId: number;
  ingredientId: number;
  qtyBase: number;
  ingredient: IngredientDTO;
}

export interface RecipeDTO {
  id: number;
  name: string;
  yieldPortions: number;
  packagingCostIdr: number;
  overheadPct: number;
  targetFoodCostPct: number;
  createdAt: string;
  items: RecipeItemDTO[];
}

export interface RecipeWithHppDTO extends RecipeDTO {
  hpp: HppResult;
}
