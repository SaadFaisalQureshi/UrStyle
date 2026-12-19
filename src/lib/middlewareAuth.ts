const PUBLIC_EXACT_ROUTES = new Set(["/"]);

const PUBLIC_PREFIX_ROUTES = [
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/auth/callback",
];

const AUTH_ROUTES = [
  "/login",
  "/register",
  "/forgot-password",
];

export function isPublicPageRoute(pathname: string): boolean {
  if (PUBLIC_EXACT_ROUTES.has(pathname)) {
    return true;
  }
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api/") ||
    pathname === "/favicon.ico" ||
    /\.(?:svg|png|jpg|jpeg|gif|webp|ico|glb|gltf)$/i.test(pathname)
  ) {
    return true;
  }
  return PUBLIC_PREFIX_ROUTES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export function isAuthPageRoute(pathname: string): boolean {
  return AUTH_ROUTES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export function isSupabaseEnvValid(
  supabaseUrl: string | undefined,
  supabaseAnonKey: string | undefined
): boolean {
  return Boolean(
    supabaseUrl &&
      supabaseAnonKey &&
      !supabaseUrl.includes("placeholder") &&
      !supabaseAnonKey.includes("placeholder")
  );
}
