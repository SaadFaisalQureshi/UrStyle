import { createServerClient, type SetAllCookies } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import {
  isAuthPageRoute,
  isPublicPageRoute,
  isSupabaseEnvValid,
} from "@/lib/middlewareAuth";
import { sanitizeRedirectPath } from "@/lib/redirectSafety";

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!isSupabaseEnvValid(supabaseUrl, supabaseAnonKey)) {
    // Fail closed in production; allow local dev without configured Supabase only in non-production
    if (process.env.NODE_ENV === "production") {
      return NextResponse.json(
        { error: "Server authentication configuration error" },
        { status: 500 }
      );
    }
    return response;
  }

  const supabase = createServerClient(supabaseUrl!, supabaseAnonKey!, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookies: Parameters<SetAllCookies>[0]) {
        cookies.forEach(({ name, value }) => request.cookies.set(name, value));
        const previousCookies = response.cookies.getAll();
        response = NextResponse.next({
          request: { headers: request.headers },
        });
        previousCookies.forEach((cookie) => response.cookies.set(cookie));
        cookies.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname, search } = request.nextUrl;
  const isAuthRoute = isAuthPageRoute(pathname);
  const isPublic = isPublicPageRoute(pathname);

  let destination: URL | undefined;
  if (!user && !isPublic) {
    destination = new URL("/login", request.url);
    destination.searchParams.set("next", sanitizeRedirectPath(pathname + search));
  } else if (user && isAuthRoute) {
    destination = new URL("/dashboard", request.url);
  }

  if (!destination) return response;

  const redirect = NextResponse.redirect(destination);
  response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  return redirect;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public files (svg, png, jpg, etc.)
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
