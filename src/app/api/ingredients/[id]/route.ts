import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, isDatabaseConfigured } from "@/db";
import { ingredients } from "@/db/schema";
import { getFriendlyDbErrorMessage } from "@/lib/db-errors";
import { mapIngredientRow } from "@/lib/queries";
import { convertToBaseUnit, getBaseUnitForCategory } from "@/lib/units";
import { ingredientInputSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

function parseId(rawId: string): number | null {
  const id = Number(rawId);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id: rawId } = await context.params;
  const id = parseId(rawId);
  if (!id) {
    return NextResponse.json(
      { error: "ID bahan baku tidak valid." },
      { status: 400 }
    );
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "DATABASE_URL belum diatur di file .env." },
      { status: 503 }
    );
  }

  try {
    const db = getDb();
    const [row] = await db
      .select()
      .from(ingredients)
      .where(eq(ingredients.id, id))
      .limit(1);

    if (!row) {
      return NextResponse.json(
        { error: "Bahan baku tidak ditemukan." },
        { status: 404 }
      );
    }

    return NextResponse.json({ data: mapIngredientRow(row) });
  } catch (error) {
    return NextResponse.json(
      { error: getFriendlyDbErrorMessage(error) },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id: rawId } = await context.params;
  const id = parseId(rawId);
  if (!id) {
    return NextResponse.json(
      { error: "ID bahan baku tidak valid." },
      { status: 400 }
    );
  }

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
    const [updated] = await db
      .update(ingredients)
      .set({
        name,
        category,
        baseUnit,
        packQtyBase: String(packQtyBase),
        purchasePriceIdr,
        wastePct: String(wastePct),
        updatedAt: new Date(),
      })
      .where(eq(ingredients.id, id))
      .returning();

    if (!updated) {
      return NextResponse.json(
        { error: "Bahan baku tidak ditemukan." },
        { status: 404 }
      );
    }

    return NextResponse.json({ data: mapIngredientRow(updated) });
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

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id: rawId } = await context.params;
  const id = parseId(rawId);
  if (!id) {
    return NextResponse.json(
      { error: "ID bahan baku tidak valid." },
      { status: 400 }
    );
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "DATABASE_URL belum diatur di file .env." },
      { status: 503 }
    );
  }

  try {
    const db = getDb();
    const [deleted] = await db
      .delete(ingredients)
      .where(eq(ingredients.id, id))
      .returning();

    if (!deleted) {
      return NextResponse.json(
        { error: "Bahan baku tidak ditemukan." },
        { status: 404 }
      );
    }

    return NextResponse.json({ deletedId: deleted.id });
  } catch (error) {
    const message = getFriendlyDbErrorMessage(error);
    const isFkError = message.includes("masih dipakai");
    return NextResponse.json(
      { error: message },
      { status: isFkError ? 409 : 500 }
    );
  }
}
