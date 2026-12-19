import type { WardrobeItemDto } from "@/types";

export async function fetchAvailableWardrobe(signal: AbortSignal, category?: string) {
  const items: WardrobeItemDto[] = [];
  const limit = 100;
  const params = new URLSearchParams({ status: "AVAILABLE", limit: String(limit) });
  if (category) params.set("category", category);

  for (let offset = 0; ; offset += limit) {
    params.set("offset", String(offset));
    const response = await fetch(`/api/wardrobe?${params}`, { signal });
    if (!response.ok) throw new Error("Could not load available wardrobe items");

    const page: { items: WardrobeItemDto[]; total: number } = await response.json();
    items.push(...page.items);
    if (page.items.length < limit || offset + page.items.length >= page.total) return items;
  }
}
