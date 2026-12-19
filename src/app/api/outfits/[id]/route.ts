import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { handleApiError, NotFoundError } from "@/lib/apiError";
import { prisma } from "@/lib/prisma";

export async function GET(_request: Request, { params }: { params: { id: string } }) {
  try {
    const { data: { user }, error } = await createClient().auth.getUser();
    if (!user || error) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const outfit = await prisma.outfit.findFirst({
      where: { id: params.id, userId: user.id },
      select: {
        id: true,
        title: true,
        items: {
          where: { wardrobeItem: { userId: user.id } },
          orderBy: [{ layerIndex: "asc" }, { id: "asc" }],
          select: { slot: true, wardrobeItem: true },
        },
      },
    });
    if (!outfit) throw new NotFoundError("Outfit not found");
    return NextResponse.json(outfit, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return handleApiError(error, "Outfit retrieval failed");
  }
}
