import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { randomUUID } from "node:crypto";
import { privateWardrobeStorage } from "@/lib/supabase/wardrobeStorage";
import { checkRateLimit } from "@/lib/rateLimit";
import { ApiDomainError, handleApiError, logServerError } from "@/lib/apiError";
import {
  getExtensionForMime,
  MAX_UPLOAD_SIZE_BYTES,
  SUPPORTED_IMAGE_TYPES_MESSAGE,
  verifyImageMagicBytes,
} from "@/lib/uploadValidation";

export const maxDuration = 60; // Allow sufficient time for image processing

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

    // Rate limit: 20 uploads per minute per user
    const rl = await checkRateLimit(`wardrobe-upload:${user.id}`, {
      limit: 20,
      windowMs: 60_000,
    });
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Upload rate limit exceeded. Please wait a moment." },
        { status: 429 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No image file provided" }, { status: 400 });
    }

    const extension = getExtensionForMime(file.type);
    if (!extension) {
      return NextResponse.json(
        { error: SUPPORTED_IMAGE_TYPES_MESSAGE },
        { status: 400 }
      );
    }

    if (file.size > MAX_UPLOAD_SIZE_BYTES) {
      return NextResponse.json(
        { error: "Image file exceeds 10MB maximum limit" },
        { status: 400 }
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    if (!verifyImageMagicBytes(buffer, file.type)) {
      return NextResponse.json(
        { error: "File contents do not match the declared image type" },
        { status: 400 }
      );
    }

    const storagePath = `${user.id}/${randomUUID()}.${extension}`;
    const storage = await privateWardrobeStorage();
    const { error: uploadError } = await storage.upload(storagePath, buffer, {
      contentType: file.type,
      upsert: false,
    });
    if (uploadError) {
      logServerError("Wardrobe upload failed", uploadError);
      throw new ApiDomainError("Could not store this image", 503);
    }
    return NextResponse.json({ storagePath }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (err: unknown) {
    return handleApiError(err, "Wardrobe upload error");
  }
}
