import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { authRepository } from "@/modules/authentication/repositories/authRepository";
import { ScheduleOutfitSchema } from "@/modules/outfit-calendar/validations";
import { checkRateLimit } from "@/lib/rateLimit";
import { handleApiError, BadRequestError } from "@/lib/apiError";
import { Prisma, TimeOfDay } from "@prisma/client";

export async function GET(request: NextRequest) {
  try {
    const supabase = createClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const searchParams = request.nextUrl.searchParams;
    const startStr = searchParams.get("start");
    const endStr = searchParams.get("end");

    const whereClause: Prisma.CalendarEntryWhereInput = { userId: user.id };

    if (startStr !== null || endStr !== null) {
      const start = new Date(startStr ?? "");
      const end = new Date(endStr ?? "");
      if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || start > end) {
        throw new BadRequestError("Enter a valid calendar date range");
      }
      whereClause.scheduledDate = {
        gte: start,
        lte: end,
      };
    }

    const entries = await prisma.calendarEntry.findMany({
      where: whereClause,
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
      orderBy: [{ scheduledDate: "asc" }, { id: "asc" }],
    });

    return NextResponse.json({ entries });
  } catch (err: unknown) {
    return handleApiError(err, "Fetch calendar entries error");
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

    const rl = await checkRateLimit(`calendar-create:${user.id}`, {
      limit: 20,
      windowMs: 60_000,
    });
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many calendar requests. Please wait a moment." },
        { status: 429 }
      );
    }

    await authRepository.ensureAppUser(user.id, user.email!);

    const body = await request.json();
    const validated = ScheduleOutfitSchema.parse(body);

    // Verify outfit ownership
    const outfit = await prisma.outfit.findFirst({
      where: { id: validated.outfitId, userId: user.id },
    });

    if (!outfit) {
      return NextResponse.json(
        { error: "Outfit not found or access denied." },
        { status: 404 }
      );
    }

    const entry = await prisma.calendarEntry.create({
      data: {
        userId: user.id,
        outfitId: validated.outfitId,
        scheduledDate: new Date(validated.scheduledDate),
        timeOfDay: validated.timeOfDay as TimeOfDay,
        occasion: validated.occasion || null,
        notes: validated.notes || null,
        isWorn: validated.isWorn,
      },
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
    });

    return NextResponse.json(entry, { status: 201 });
  } catch (err: unknown) {
    return handleApiError(err, "Schedule calendar entry error");
  }
}
