import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { styleRuleEvaluator } from "@/modules/outfit-styling-engine/services/styleRuleEvaluator";
import { ruleEvaluationEngine } from "@/modules/outfit-generation-engine/services/ruleEvaluationEngine";
import { normalizeOccasion, normalizeStyle } from "@/modules/outfit-generation-engine/constants/vocabulary";
import { prisma } from "@/lib/prisma";
import { handleApiError, NotFoundError } from "@/lib/apiError";
import { CreateWardrobeItemSchema } from "@/modules/digital-wardrobe/validations";
import type { WardrobeItemDto } from "@/types";
import { z } from "zod";

const AnalyzeStylingSchema = z.object({
  items: z.array(CreateWardrobeItemSchema.extend({ id: z.string().min(1) }).passthrough()).max(16).optional(),
  itemIds: z.array(z.string().uuid()).max(16).optional(),
  occasion: z.string().default("CASUAL_OUTING"),
  formality: z.string().default("SMART_CASUAL"),
});

export async function POST(request: NextRequest) {
  try {
    const supabase = createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rawBody = await request.json();
    const { items: providedItems, itemIds, occasion, formality } = AnalyzeStylingSchema.parse(rawBody);

    let itemsToAnalyze: WardrobeItemDto[] = (providedItems || []).map((item) => ({
      ...item,
      userId: user.id,
      wearCount: 0,
      weatherSuitability: [],
      createdAt: "",
      updatedAt: "",
    }));

    // If itemIds are provided instead of full items, fetch from database ensuring user ownership
    if (itemIds?.length) {
      const owned = await prisma.wardrobeItem.findMany({
        where: {
          id: { in: itemIds },
          userId: user.id, // Strictly scoped to authenticated user
        },
      });
      if (owned.length !== new Set(itemIds).size) throw new NotFoundError("One or more wardrobe items were not found");
      itemsToAnalyze = owned as unknown as WardrobeItemDto[];
    }

    if (!itemsToAnalyze || itemsToAnalyze.length === 0) {
      return NextResponse.json({ error: "No items provided for analysis" }, { status: 400 });
    }

    // Run rule evaluation engine for compatibility scores
    const normalizedOccasion = normalizeOccasion(occasion);
    const normalizedStyle = normalizeStyle(formality);

    const scoreResult = ruleEvaluationEngine.scoreOutfit(
      itemsToAnalyze,
      normalizedOccasion,
      normalizedStyle,
      "ALL_SEASON"
    );

    // Run style rule evaluator for detailed editorial recommendations
    const stylingResult = styleRuleEvaluator.evaluateOutfit(
      itemsToAnalyze,
      normalizedOccasion,
      formality.trim().toUpperCase()
    );

    return NextResponse.json({
      score: scoreResult,
      styling: stylingResult,
    });
  } catch (err: unknown) {
    return handleApiError(err, "Styling analysis error");
  }
}
