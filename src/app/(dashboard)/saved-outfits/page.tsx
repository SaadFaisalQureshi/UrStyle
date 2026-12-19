"use client";

import { wardrobeImageSrc } from "@/lib/wardrobeImage";
import React, { Suspense, useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Header } from "@/components/layout/Header";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { OutfitCard } from "@/components/common/OutfitCard";
import { EmptyState } from "@/components/common/EmptyState";
import { Bookmark, Sparkles, Loader2 } from "lucide-react";
import type { OutfitDto } from "@/types";

interface SavedOutfitEntry {
  id: string;
  collectionId?: string | null;
  outfit: OutfitDto & {
    stylingInstructions?: Array<{ instruction: string }>;
  };
}

export default function SavedOutfitsPage() {
  return <Suspense fallback={<p>Loading saved outfits…</p>}><SavedOutfitsContent /></Suspense>;
}

function SavedOutfitsContent() {
  const collectionId = useSearchParams().get("collectionId");
  const [savedOutfits, setSavedOutfits] = useState<SavedOutfitEntry[]>([]);
  const [collections, setCollections] = useState<Array<{ id: string; name: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    async function loadSavedOutfits() {
      try {
        setLoading(true);
        setError(null);
        const query = collectionId ? `?collectionId=${encodeURIComponent(collectionId)}` : "";
        const [res, collectionResponse] = await Promise.all([
          fetch(`/api/outfits${query}`, { signal: controller.signal }),
          fetch("/api/collections", { signal: controller.signal }),
        ]);
        if (!res.ok) {
          throw new Error("Failed to load saved outfits");
        }
        const data = await res.json();
        if (controller.signal.aborted) return;
        setSavedOutfits(data.savedOutfits || []);
        if (collectionResponse.ok) {
          const data = await collectionResponse.json();
          if (!controller.signal.aborted) setCollections(data.collections || []);
        }
      } catch (err: unknown) {
        if (!controller.signal.aborted) setError("Could not load saved outfits");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void loadSavedOutfits();
    return () => controller.abort();
  }, [collectionId]);

  const handleRemoveBookmark = async (savedOutfitId: string) => {
    try {
      const res = await fetch(`/api/saved-outfits/${savedOutfitId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        throw new Error("Failed to remove bookmark");
      }
      setSavedOutfits((prev) => prev.filter((o) => o.id !== savedOutfitId));
    } catch (err) {
      setError("Could not remove this saved outfit.");
    }
  };

  const handleMove = async (id: string, value: string) => {
    try {
      setError(null);
      const target = value || null;
      const response = await fetch(`/api/saved-outfits/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ collectionId: target }),
      });
      if (!response.ok) throw new Error("Move failed");
      setSavedOutfits((entries) => collectionId && target !== collectionId
        ? entries.filter((entry) => entry.id !== id)
        : entries.map((entry) => entry.id === id ? { ...entry, collectionId: target } : entry)
      );
    } catch {
      setError("Could not move this outfit.");
    }
  };

  return (
    <div className="space-y-8">
      <Header
        eyebrow="Personal Archive • Bookmarked Looks"
        title={collections.find((collection) => collection.id === collectionId)?.name || "Saved Outfits"}
        description="Your personal archive of bookmarked ensembles and favorite combinations."
        actions={
          <Link href="/outfits"
            className={cn(buttonVariants({ variant: "default", size: "sm" }), "gap-2 text-xs")}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Explore Generator</span>
          </Link>
        }
      />
      {collectionId && <Link href="/saved-outfits" className="text-sm underline">All Saved Outfits</Link>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 space-y-3">
          <Loader2 className="h-6 w-6 animate-spin text-charcoal/60" />
          <p className="text-xs text-muted-foreground font-mono">Loading your saved archive...</p>
        </div>
      ) : savedOutfits.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {savedOutfits.map((entry) => {
            const outfit = entry.outfit;
            const items = (outfit?.items || []).map((it) => ({
              wardrobeItemId: it.wardrobeItemId,
              slot: it.slot,
              name: it.wardrobeItem?.name || "Garment",
              category: it.wardrobeItem?.category || "TOP",
              colorPrimary: it.wardrobeItem?.colorPrimary || "#292624",
              imageUrl: it.wardrobeItem && wardrobeImageSrc(it.wardrobeItem),
            }));

            const stylingTip =
              outfit?.stylingInstructions?.[0]?.instruction ||
              outfit?.description ||
              "Designed for refined balance and natural proportion.";

            return (
              <div key={entry.id} className="space-y-2">
              <OutfitCard
                id={entry.id}
                outfitId={outfit.id}
                title={outfit?.title || "Curated Ensemble"}
                occasion={outfit?.occasion || "CASUAL_OUTING"}
                formality={outfit?.formality || "SMART_CASUAL"}
                compatibilityScore={outfit?.compatibilityScore}
                items={items}
                stylingTip={stylingTip}
                isSaved={true}
                onBookmarkToggle={() => handleRemoveBookmark(entry.id)}
              />
              {collections.length > 0 && (
                <label className="flex items-center gap-2 text-xs">
                  Collection
                  <select
                    className="rounded border border-border bg-card p-2"
                    value={entry.collectionId ?? ""}
                    onChange={(event) => handleMove(entry.id, event.target.value)}
                  >
                    <option value="">Unfiled</option>
                    {collections.map((collection) => (
                      <option key={collection.id} value={collection.id}>{collection.name}</option>
                    ))}
                  </select>
                </label>
              )}
              </div>
            );
          })}
        </div>
      ) : (
        <EmptyState
          title="No saved outfits yet"
          description="Save generated combinations or build your own looks to store them here for easy daily access."
          icon={Bookmark}
          actionLabel="Generate an Outfit"
          onAction={() => (window.location.href = "/outfits")}
        />
      )}
    </div>
  );
}
