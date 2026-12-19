import { createAdminClient } from "./admin";
import { ApiDomainError, logServerError } from "../apiErrorCore";

export async function privateWardrobeStorage() {
  const admin = createAdminClient();
  const name = process.env.NEXT_PUBLIC_STORAGE_BUCKET_WARDROBE || "wardrobe-items";
  const { data, error } = await admin.storage.getBucket(name);
  if (error || data?.public !== false) {
    if (error) logServerError("Wardrobe bucket verification failed", error);
    throw new ApiDomainError("Private wardrobe storage is unavailable", 503);
  }
  return admin.storage.from(name);
}
