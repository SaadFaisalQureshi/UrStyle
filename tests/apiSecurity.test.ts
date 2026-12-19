import test from "node:test";
import assert from "node:assert/strict";
import { z } from "zod";
import {
  getExtensionForMime,
  SUPPORTED_IMAGE_TYPES_MESSAGE,
  verifyImageMagicBytes,
} from "../src/lib/uploadValidation.ts";
import {
  ForbiddenError,
  NotFoundError,
  resolveApiErrorPayload,
} from "../src/lib/apiErrorCore.ts";
import { sanitizeRedirectPath } from "../src/lib/redirectSafety.ts";
import {
  isAuthPageRoute,
  isPublicPageRoute,
  isSupabaseEnvValid,
} from "../src/lib/middlewareAuth.ts";
import { checkRateLimit } from "../src/lib/rateLimit.ts";
import { isOwnedWardrobePath, wardrobeImageSrc } from "../src/lib/wardrobeImage.ts";
import { GenerateOutfitsInputSchema } from "../src/modules/outfit-generation-engine/validations/index.ts";
import { normalizeStyle } from "../src/modules/outfit-generation-engine/constants/vocabulary.ts";

test("Upload Validation: maps MIME types to safe extensions and lists HEIC", () => {
  assert.equal(getExtensionForMime("image/jpeg"), "jpg");
  assert.equal(getExtensionForMime("image/png"), "png");
  assert.equal(getExtensionForMime("image/webp"), "webp");
  assert.equal(getExtensionForMime("image/avif"), "avif");
  assert.equal(getExtensionForMime("image/heic"), "heic");
  assert.equal(getExtensionForMime("image/svg+xml"), null);
  assert.ok(SUPPORTED_IMAGE_TYPES_MESSAGE.includes("HEIC"));
});

test("Upload Validation: verifies magic bytes and rejects mismatched payloads", () => {
  const jpegBuf = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
  const pngBuf = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  const webpBuf = Buffer.from("RIFF1234WEBP", "ascii");
  const avifBuf = Buffer.from("\x00\x00\x00\x1cftypavif", "ascii");
  const heicBuf = Buffer.from("\x00\x00\x00\x18ftypheic", "ascii");
  const fakeBuf = Buffer.from("<script>alert(1)</script>", "utf8");

  assert.equal(verifyImageMagicBytes(jpegBuf, "image/jpeg"), true);
  assert.equal(verifyImageMagicBytes(pngBuf, "image/png"), true);
  assert.equal(verifyImageMagicBytes(webpBuf, "image/webp"), true);
  assert.equal(verifyImageMagicBytes(avifBuf, "image/avif"), true);
  assert.equal(verifyImageMagicBytes(heicBuf, "image/heic"), true);

  assert.equal(verifyImageMagicBytes(pngBuf, "image/jpeg"), false);
  assert.equal(verifyImageMagicBytes(fakeBuf, "image/png"), false);
});

test("handleApiError: maps ZodError, domain errors, and masks unknown errors", () => {
  const schema = z.object({ name: z.string().min(2) });
  let zodErr: unknown;
  try {
    schema.parse({ name: "" });
  } catch (e) {
    zodErr = e;
  }

  const zodRes = resolveApiErrorPayload(zodErr);
  assert.equal(zodRes.status, 400);
  assert.equal(zodRes.body.error, "Validation failed");
  assert.ok(Array.isArray(zodRes.body.details) && zodRes.body.details.length > 0);

  const notFoundRes = resolveApiErrorPayload(new NotFoundError("Item missing"));
  assert.equal(notFoundRes.status, 404);

  const forbiddenRes = resolveApiErrorPayload(new ForbiddenError("Forbidden"));
  assert.equal(forbiddenRes.status, 403);

  const unknownRes = resolveApiErrorPayload(new Error("SENSITIVE_DB_CONNECTION_STRING"));
  assert.equal(unknownRes.status, 500);
  assert.equal(unknownRes.body.error, "Internal server error");
});

test("Provider diagnostics and submitted values stay out of API error responses", (t) => {
  const log = t.mock.method(console, "error", () => {});
  const diagnostic = "internal connection details not found";
  assert.deepEqual(resolveApiErrorPayload(new Error(diagnostic)), {
    status: 500, body: { error: "Internal server error" },
  });
  assert.equal(JSON.stringify(log.mock.calls.map((call) => call.arguments)).includes(diagnostic), false);
  const invalid = z.string().refine(() => false, diagnostic).safeParse("value");
  if (!invalid.success) {
    assert.equal(JSON.stringify(resolveApiErrorPayload(invalid.error)).includes(diagnostic), false);
  }
});

test("Middleware & Redirect Safety: prevents open-redirects and protects routes by default", () => {
  assert.equal(sanitizeRedirectPath("/wardrobe?tab=1"), "/wardrobe?tab=1");
  assert.equal(sanitizeRedirectPath("//evil.com"), "/dashboard");
  assert.equal(sanitizeRedirectPath("/\\evil.com"), "/dashboard");
  assert.equal(sanitizeRedirectPath("https://evil.com"), "/dashboard");
  assert.equal(sanitizeRedirectPath(null), "/dashboard");
  assert.equal(sanitizeRedirectPath("/studio?title=Everyday%20Look"), "/studio?title=Everyday%20Look");
  assert.equal(sanitizeRedirectPath("/folder/%0Afile"), "/dashboard");
  assert.equal(sanitizeRedirectPath("/folder/%ZZ"), "/dashboard");

  assert.equal(isPublicPageRoute("/"), true);
  assert.equal(isPublicPageRoute("/login"), true);
  assert.equal(isPublicPageRoute("/reset-password"), true);
  assert.equal(isAuthPageRoute("/reset-password"), false);
  assert.equal(isPublicPageRoute("/auth/callback"), true);
  assert.equal(isPublicPageRoute("/dashboard"), false);
  assert.equal(isPublicPageRoute("/new-admin-panel"), false);

  assert.equal(isSupabaseEnvValid(undefined, "key"), false);
  assert.equal(isSupabaseEnvValid("https://placeholder.supabase.co", "key"), false);
  assert.equal(isSupabaseEnvValid("https://real.supabase.co", "eyJabc"), true);
});

test("Wardrobe image paths are owner scoped and private images use the renewal route", () => {
  assert.equal(isOwnedWardrobePath("owner/photo.jpg", "owner"), true);
  assert.equal(isOwnedWardrobePath("other/photo.jpg", "owner"), false);
  assert.equal(isOwnedWardrobePath("owner/subfolder/photo.jpg", "owner"), false);
  assert.equal(wardrobeImageSrc({
    id: "coat", storagePath: "owner/photo.jpg", imageUrl: "https://storage.example/expired",
  }), "/api/wardrobe/coat/image");
  assert.equal(wardrobeImageSrc({ id: "coat", imageUrl: "https://storage.example/public" }), undefined);
});

test("All four formality options validate and Business Formal scores as Classic Tailoring", () => {
  for (const style of ["CASUAL", "SMART_CASUAL", "BUSINESS_CASUAL", "BUSINESS_FORMAL"]) {
    const input = GenerateOutfitsInputSchema.parse({ preferredStyle: style });
    assert.equal(normalizeStyle(input.preferredStyle), style === "BUSINESS_FORMAL" ? "FORMAL" : style);
  }
});

test("Rate Limit: async checkRateLimit enforces sliding window limits", async () => {
  const key = `test-rl-${Date.now()}`;
  const r1 = await checkRateLimit(key, { limit: 2, windowMs: 60_000 });
  const r2 = await checkRateLimit(key, { limit: 2, windowMs: 60_000 });
  const r3 = await checkRateLimit(key, { limit: 2, windowMs: 60_000 });

  assert.equal(r1.allowed, true);
  assert.equal(r1.remaining, 1);
  assert.equal(r2.allowed, true);
  assert.equal(r2.remaining, 0);
  assert.equal(r3.allowed, false);
  assert.equal(r3.remaining, 0);
});
