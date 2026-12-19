import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { authRepository } from "@/modules/authentication/repositories/authRepository";
import { CreateCollectionSchema } from "@/modules/collections/validations";
import { checkRateLimit } from "@/lib/rateLimit";
import { handleApiError } from "@/lib/apiError";

export async function GET() {
  try {
    const supabase = createClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const collections = await prisma.savedCollection.findMany({
      where: { userId: user.id },
      include: {
        savedOutfits: {
          where: { userId: user.id, outfit: { userId: user.id } },
          include: {
            outfit: {
              include: {
                items: {
                  include: {
                    wardrobeItem: true,
                  },
                },
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ collections });
  } catch (err: unknown) {
    return handleApiError(err, "Fetch collections error");
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = createClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rl = await checkRateLimit(`collection-create:${user.id}`, {
      limit: 20,
      windowMs: 60_000,
    });
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many collection requests. Please wait a moment." },
        { status: 429 }
      );
    }

    await authRepository.ensureAppUser(user.id, user.email!);

    const body = await request.json();
    const validated = CreateCollectionSchema.parse(body);

    const collection = await prisma.savedCollection.create({
      data: {
        userId: user.id,
        name: validated.name,
        description: validated.description || null,
        isPrivate: validated.isPrivate,
        coverImageUrl: validated.coverImageUrl || null,
      },
    });

    return NextResponse.json(collection, { status: 201 });
  } catch (err: unknown) {
    return handleApiError(err, "Create collection error");
  }
}
