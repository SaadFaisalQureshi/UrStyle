import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { authRepository } from "@/modules/authentication/repositories/authRepository";
import { savedOutfitService } from "@/modules/saved-outfits/services/savedOutfitService";
import { SaveOutfitEnsembleSchema } from "@/modules/saved-outfits/validations";
import { checkRateLimit } from "@/lib/rateLimit";
import { handleApiError } from "@/lib/apiError";

export async function GET(request: NextRequest) {
  try {
    const supabase = createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const collectionId = request.nextUrl.searchParams.get("collectionId") || undefined;
    const savedOutfits = await savedOutfitService.getSavedOutfits(user.id, collectionId);

    return NextResponse.json({ savedOutfits });
  } catch (err: unknown) {
    return handleApiError(err, "Fetch saved outfits error");
  }
}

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

    // Rate limiting: 20 outfit saves per minute per user
    const rl = await checkRateLimit(`save-outfit:${user.id}`, { limit: 20, windowMs: 60_000 });
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many outfit save requests. Please wait a moment." },
        { status: 429 }
      );
    }

    await authRepository.ensureAppUser(user.id, user.email!);

    const rawBody = await request.json();

    interface RawOutfitItem {
      wardrobeItemId?: string;
      item?: { id?: string };
      id?: string;
      slot?: string;
      layerIndex?: number;
    }
    interface RawStylingInstruction {
      slot?: string;
      instruction?: string;
      action?: string;
      tipType?: string;
      category?: string;
    }

    // Map any flexible client payload shape into standard schema
    const formattedPayload = {
      title: rawBody.title || "Curated Outfit Ensemble",
      description: rawBody.description,
      occasion: rawBody.occasion || "CASUAL_OUTING",
      formality: rawBody.formality || "SMART_CASUAL",
      season: rawBody.season || "ALL_SEASON",
      generationSource: "DETERMINISTIC_ENGINE",
      compatibilityScore: rawBody.compatibilityScore != null ? Number(rawBody.compatibilityScore) : null,
      colorHarmonyScore: rawBody.colorHarmonyScore != null ? Number(rawBody.colorHarmonyScore) : null,
      styleBalanceScore: rawBody.styleBalanceScore != null ? Number(rawBody.styleBalanceScore) : null,
      items: Array.isArray(rawBody.items)
        ? (rawBody.items as RawOutfitItem[]).map((it) => ({
            wardrobeItemId: it.wardrobeItemId || it.item?.id || it.id,
            slot: it.slot || "INNER_TOP",
            layerIndex: it.layerIndex ?? 0,
          }))
        : [],
      stylingInstructions: Array.isArray(rawBody.stylingInstructions)
        ? (rawBody.stylingInstructions as Array<string | RawStylingInstruction>).map((si) => ({
            slot: typeof si === "string" ? "INNER_TOP" : si.slot || "INNER_TOP",
            instruction: typeof si === "string" ? si : si.instruction || si.action,
            tipType: typeof si === "string" ? "LAYER" : si.tipType || si.category || "LAYER",
          }))
        : undefined,
      notes: rawBody.notes,
    };

    const validatedInput = SaveOutfitEnsembleSchema.parse(formattedPayload);

    const saved = await savedOutfitService.saveOutfitEnsemble(user.id, validatedInput);

    return NextResponse.json(saved, { status: 201 });
  } catch (err: unknown) {
    return handleApiError(err, "Save outfit error");
  }
}
