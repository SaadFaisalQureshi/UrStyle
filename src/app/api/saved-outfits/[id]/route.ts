import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { savedOutfitService } from "@/modules/saved-outfits/services/savedOutfitService";
import { handleApiError, NotFoundError } from "@/lib/apiError";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

interface RouteParams {
  params: {
    id: string;
  };
}

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const { data: { user }, error } = await createClient().auth.getUser();
    if (!user || error) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const { collectionId } = z.object({ collectionId: z.string().uuid().nullable() }).parse(await request.json());
    const result = await prisma.$transaction(async (tx) => {
      if (collectionId) {
        const collection = await tx.savedCollection.findFirst({
          where: { id: collectionId, userId: user.id }, select: { id: true },
        });
        if (!collection) throw new NotFoundError("Collection not found");
      }
      return tx.savedOutfit.updateMany({
        where: { id: params.id, userId: user.id, outfit: { userId: user.id } },
        data: { collectionId },
      });
    });
    if (!result.count) throw new NotFoundError("Saved outfit not found");
    return NextResponse.json({ collectionId });
  } catch (error) {
    return handleApiError(error, "Move saved outfit failed");
  }
}

export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const supabase = createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const deleted = await savedOutfitService.deleteSavedOutfit(params.id, user.id);
    if (!deleted.count) throw new NotFoundError("Saved outfit not found");

    return NextResponse.json({ success: true, message: "Saved outfit removed" });
  } catch (err: unknown) {
    return handleApiError(err, "Delete saved outfit error");
  }
}
