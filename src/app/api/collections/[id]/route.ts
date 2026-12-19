import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, NotFoundError } from "@/lib/apiError";
import { UpdateCollectionSchema } from "@/modules/collections/validations";
import { Prisma } from "@prisma/client";

interface RouteParams {
  params: {
    id: string;
  };
}

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const { data: { user }, error } = await createClient().auth.getUser();
    if (!user || error) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const data = UpdateCollectionSchema.parse(await request.json());
    return NextResponse.json(await prisma.savedCollection.update({
      where: { id: params.id, userId: user.id },
      data,
    }));
  } catch (error) {
    const notFound = error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025";
    return handleApiError(notFound ? new NotFoundError("Collection not found") : error, "Update collection error");
  }
}

export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const supabase = createClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const existing = await prisma.savedCollection.findFirst({
      where: { id: params.id, userId: user.id },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Collection not found or access denied" },
        { status: 404 }
      );
    }

    await prisma.savedCollection.delete({ where: { id: params.id, userId: user.id } });

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    return handleApiError(err, "Delete collection error");
  }
}
