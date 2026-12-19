export const ALLOWED_IMAGE_MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
  "image/heic": "heic",
};

export const SUPPORTED_IMAGE_TYPES_MESSAGE =
  "Invalid file type. Supported: JPG, PNG, WEBP, AVIF, HEIC";

export const MAX_UPLOAD_SIZE_BYTES = 10 * 1024 * 1024; // 10MB

export function getExtensionForMime(mimeType: string): string | null {
  return Object.hasOwn(ALLOWED_IMAGE_MIME_TO_EXT, mimeType) ? ALLOWED_IMAGE_MIME_TO_EXT[mimeType] : null;
}

export function verifyImageMagicBytes(buffer: Buffer, mimeType: string): boolean {
  if (!buffer || buffer.length < 12) {
    return false;
  }

  switch (mimeType) {
    case "image/jpeg":
      // JPEG starts with FF D8 FF
      return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;

    case "image/png":
      return buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));

    case "image/webp":
      // WEBP starts with RIFF....WEBP
      return (
        buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
        buffer.subarray(8, 12).toString("ascii") === "WEBP"
      );

    case "image/avif":
    case "image/heic": {
      if (buffer.subarray(4, 8).toString("ascii") !== "ftyp") return false;
      const brands = mimeType === "image/avif" ? ["avif", "avis"] : ["heic", "heix", "hevc", "hevx"];
      if (brands.includes(buffer.subarray(8, 12).toString("ascii"))) return true;
      const boxLength = Math.min(buffer.readUInt32BE(0), buffer.length);
      for (let offset = 16; offset + 4 <= boxLength; offset += 4) {
        if (brands.includes(buffer.subarray(offset, offset + 4).toString("ascii"))) return true;
      }
      return false;
    }

    default:
      return false;
  }
}
