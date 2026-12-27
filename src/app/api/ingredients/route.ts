import { NextResponse } from "next/server";
import { asc } from "drizzle-orm";
import { getDb, isDatabaseConfigured } from "@/db";
import { ingredients } from "@/db/schema";
import { getFriendlyDbErrorMessage } from "@/lib/db-errors";
import { mapIngredientRow } from "@/lib/queries";
import { convertToBaseUnit, getBaseUnitForCategory } from "@/lib/units";
import { ingredientInputSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "DATABASE_URL belum diatur di file .env." },
      { status: 503 }
    );
  }

  try {
    const db = getDb();
    const rows = await db
      .select()
      .from(ingredients)
      .orderBy(asc(ingredients.name));
    return NextResponse.json({ data: rows.map(mapIngredientRow) });
  } catch (error) {
    return NextResponse.json(
      { error: getFriendlyDbErrorMessage(error) },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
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

  const parsed = ingredientInputSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return NextResponse.json(
      {
        error: firstIssue?.message ?? "Input bahan baku tidak valid.",
        issues: parsed.error.flatten(),
      },
      { status: 400 }
    );
  }

  try {
    const { name, category, packQty, packUnit, purchasePriceIdr, wastePct } =
      parsed.data;
    const baseUnit = getBaseUnitForCategory(category);
    const packQtyBase = convertToBaseUnit(packQty, packUnit, category);

    const db = getDb();
    const [created] = await db
      .insert(ingredients)
      .values({
        name,
        category,
        baseUnit,
        packQtyBase: String(packQtyBase),
        purchasePriceIdr,
        wastePct: String(wastePct),
        updatedAt: new Date(),
      })
      .returning();

    return NextResponse.json(
      { data: mapIngredientRow(created) },
      { status: 201 }
    );
  } catch (error) {
    const message = getFriendlyDbErrorMessage(error);
    const isClientErr =
      message.includes("sudah ada") ||
      message.includes("tidak cocok") ||
      message.includes("lebih dari 0");
    return NextResponse.json(
      { error: message },
      { status: isClientErr ? 409 : 500 }
    );
  }
}
