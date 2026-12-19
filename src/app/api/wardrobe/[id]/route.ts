import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { wardrobeService } from "@/modules/digital-wardrobe/services/wardrobeService";
import { UpdateWardrobeItemSchema } from "@/modules/digital-wardrobe/validations";
import { handleApiError } from "@/lib/apiError";

interface RouteParams {
  params: {
    id: string;
  };
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const supabase = createClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const item = await wardrobeService.getItem(params.id, user.id);
    return NextResponse.json(item);
  } catch (err: unknown) {
    return handleApiError(err, "Fetch wardrobe item error");
  }
}

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const supabase = createClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const validatedData = UpdateWardrobeItemSchema.parse(body);

    const updated = await wardrobeService.editItem(params.id, user.id, validatedData);
    return NextResponse.json(updated);
  } catch (err: unknown) {
    return handleApiError(err, "Update wardrobe item error");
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

    await wardrobeService.removeItem(params.id, user.id);
    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    return handleApiError(err, "Delete wardrobe item error");
  }
}
