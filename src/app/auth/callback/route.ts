import { createClient } from "@/lib/supabase/server";
import { NextResponse, type NextRequest } from "next/server";
import { authRepository } from "@/modules/authentication/repositories/authRepository";
import { sanitizeRedirectPath } from "@/lib/redirectSafety";
import { logServerError } from "@/lib/apiErrorCore";

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const next = sanitizeRedirectPath(requestUrl.searchParams.get("next"), "/dashboard");

  if (!code) {
    return NextResponse.redirect(new URL("/login?error=auth_callback_failed", requestUrl.origin));
  }

  try {
    const supabase = createClient();
    const flowId = requestUrl.searchParams.get("sb_flow_id");
    const { data, error } = await supabase.auth.exchangeCodeForSession(
      code,
      flowId === null ? undefined : { flowId }
    );

    if (!error && data.session && data.user) {
      if ("redirectType" in data && data.redirectType === "recovery") {
        return NextResponse.redirect(new URL("/reset-password", requestUrl.origin));
      }
      if (data.user.email) await authRepository.ensureAppUser(data.user.id, data.user.email);
      const destination = new URL(next, requestUrl.origin);
      return NextResponse.redirect(destination.pathname === "/reset-password"
        ? new URL("/dashboard", requestUrl.origin)
        : destination);
    }
  } catch (error) {
    logServerError("Auth callback failed", error);
  }

  return NextResponse.redirect(new URL("/login?error=auth_callback_failed", requestUrl.origin));
}
