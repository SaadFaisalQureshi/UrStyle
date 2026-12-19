import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/apiError";
import { createClient } from "@/lib/supabase/server";
import { calendarRepository } from "@/modules/outfit-calendar/repositories/calendarRepository";
import { MarkOutfitWornSchema } from "@/modules/outfit-calendar/validations";

export async function POST(request: Request) {
  try {
    const { data: { user }, error } = await createClient().auth.getUser();
    if (!user || error) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const { outfitId, date } = MarkOutfitWornSchema.parse(await request.json());
    return NextResponse.json(await calendarRepository.markWorn(user.id, outfitId, date));
  } catch (error) {
    return handleApiError(error, "Mark outfit worn failed");
  }
}
