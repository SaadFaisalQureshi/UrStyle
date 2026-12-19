import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { privateWardrobeStorage } from "@/lib/supabase/wardrobeStorage";
import { handleApiError, NotFoundError, ApiDomainError, logServerError } from "@/lib/apiError";
import { isOwnedWardrobePath } from "@/lib/wardrobeImage";
import { prisma } from "@/lib/prisma";

const noStore = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };

export async function GET(_request: Request, { params }: { params: { id: string } }) {
  try {
    const { data: { user }, error } = await createClient().auth.getUser();
    if (error || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: noStore });
    }

    const garment = await prisma.wardrobeItem.findFirst({
      where: { id: params.id, userId: user.id },
      select: { storagePath: true },
    });
    if (!garment?.storagePath || !isOwnedWardrobePath(garment.storagePath, user.id)) {
      throw new NotFoundError("Wardrobe image not found");
    }

    const storage = await privateWardrobeStorage();
    const signed = await storage.createSignedUrl(garment.storagePath, 300);
    if (signed.error || !signed.data?.signedUrl) {
      logServerError("Wardrobe image signing failed", signed.error);
      throw new ApiDomainError("Wardrobe image is unavailable", 503);
    }
    return NextResponse.redirect(signed.data.signedUrl, { headers: noStore });
  } catch (error) {
    const response = handleApiError(error, "Wardrobe image retrieval failed");
    response.headers.set("Cache-Control", noStore["Cache-Control"]);
    return response;
  }
}
