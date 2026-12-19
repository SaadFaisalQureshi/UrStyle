export function isOwnedWardrobePath(path: string, userId: string): boolean {
  const [owner, filename, ...other] = path.split("/");
  return owner === userId && other.length === 0 &&
    /^[a-z0-9-]+\.(?:jpg|jpeg|png|webp|avif|heic)$/i.test(filename ?? "");
}

export function wardrobeImageSrc(item: {
  id?: string;
  storagePath?: string | null;
  imageUrl?: string | null;
}): string | undefined {
  if (item.id && item.storagePath && !item.storagePath.startsWith("local/")) {
    return `/api/wardrobe/${encodeURIComponent(item.id)}/image`;
  }
  // Preserve images from older local installs that stored image data inline.
  if (item.imageUrl && /^data:image\/(?:jpeg|png|webp|avif|heic);base64,/i.test(item.imageUrl)) {
    return item.imageUrl;
  }
}
