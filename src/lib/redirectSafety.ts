export function sanitizeRedirectPath(
  next: string | null | undefined,
  fallback = "/dashboard"
): string {
  if (!next || typeof next !== "string") {
    return fallback;
  }

  const path = next.split(/[?#]/, 1)[0];
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\") ||
      Array.from(next).some((character) => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127) ||
      /%(?:25)*(?:2f|5c|[01][0-9a-f]|7f)|%(?![0-9a-f]{2})/i.test(path)) {
    return fallback;
  }
  try {
    // Relative destinations use the same origin regardless of the deployment hostname.
    const origin = "https://styleos.invalid";
    const url = new URL(next, origin);
    if (url.origin !== origin || url.pathname.startsWith("//")) return fallback;
    return url.pathname + url.search + url.hash;
  } catch {
    return fallback;
  }
}
