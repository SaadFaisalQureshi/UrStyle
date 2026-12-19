import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { authRepository } from "@/modules/authentication/repositories/authRepository";
import { savedOutfitService } from "@/modules/saved-outfits/services/savedOutfitService";
import { SaveOutfitEnsembleSchema } from "@/modules/saved-outfits/validations";
import { checkRateLimit } from "@/lib/rateLimit";
import { handleApiError } from "@/lib/apiError";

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

    // Rate limiting
    const rl = await checkRateLimit(`custom-outfit:${user.id}`, { limit: 20, windowMs: 60_000 });
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many outfit save requests. Please wait a moment." },
        { status: 429 }
      );
    }

    await authRepository.ensureAppUser(user.id, user.email!);

    const rawBody = await request.json();

    interface RawCustomItem {
      wardrobeItemId?: string;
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

    const formattedPayload = {
      title: rawBody.title || "Custom Wardrobe Ensemble",
      description: rawBody.description,
      occasion: rawBody.occasion || "CASUAL_OUTING",
      formality: rawBody.formality || "SMART_CASUAL",
      season: rawBody.season || "ALL_SEASON",
      generationSource: "MANUAL_BUILDER",
      compatibilityScore: rawBody.compatibilityScore != null ? Number(rawBody.compatibilityScore) : null,
      items: Array.isArray(rawBody.items)
        ? (rawBody.items as RawCustomItem[]).map((it) => ({
            wardrobeItemId: it.wardrobeItemId || it.id,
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

    const savedOutfit = await savedOutfitService.saveOutfitEnsemble(user.id, validatedInput);

    return NextResponse.json(savedOutfit, { status: 201 });
  } catch (err: unknown) {
    return handleApiError(err, "Save custom outfit error");
  }
}
