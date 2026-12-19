import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { handleApiError } from "@/lib/apiError";

export async function POST() {
  try {
    const supabase = createClient();
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error && error.name !== "AuthSessionMissingError") throw error;
    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    return handleApiError(err, "Signout error");
  }
}
