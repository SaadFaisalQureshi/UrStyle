"use client";

import { wardrobeImageSrc } from "@/lib/wardrobeImage";
import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { StatCard } from "@/components/common/StatCard";
import { GarmentCard } from "@/components/common/GarmentCard";
import { OutfitCard } from "@/components/common/OutfitCard";
import { OutfitOfTheDayCard } from "@/components/common/OutfitOfTheDayCard";
import { SectionHeader } from "@/components/common/SectionHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  Shirt,
  Sparkles,
  Box,
  Calendar,
  Plus,
  ArrowRight,
  TrendingUp,
  Tag,
  Loader2,
} from "lucide-react";
import type { OutfitDto, WardrobeItemDto } from "@/types";

interface DashboardSavedOutfitEntry {
  id: string;
  outfit: OutfitDto & {
    stylingInstructions?: Array<{ instruction: string }>;
  };
}

export default function DashboardPage() {
  const [loading, setLoading] = useState(true);
  const [userName, setUserName] = useState<string>("there");
  const [totalItems, setTotalItems] = useState<number>(0);
  const [recentGarments, setRecentGarments] = useState<WardrobeItemDto[]>([]);
  const [recentOutfits, setRecentOutfits] = useState<DashboardSavedOutfitEntry[]>([]);
  const [totalSavedOutfits, setTotalSavedOutfits] = useState<number>(0);
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    async function loadDashboardData() {
      try {
        setLoading(true);

        // Fetch onboarding / profile info
        const profilePromise = fetch("/api/onboarding")
          .then((res) => (res.ok ? res.json() : null))
          .catch(() => null);

        // Fetch wardrobe items
        const wardrobePromise = fetch("/api/wardrobe?limit=5&sortBy=recently_added")
          .then((res) => (res.ok ? res.json() : null))
          .catch(() => null);

        // Fetch saved outfits
        const outfitsPromise = fetch("/api/outfits")
          .then((res) => (res.ok ? res.json() : null))
          .catch(() => null);

        const [profileData, wardrobeData, outfitsData] = await Promise.all([
          profilePromise,
          wardrobePromise,
          outfitsPromise,
        ]);

        if (profileData?.profile?.displayName) {
          setUserName(profileData.profile.displayName);
        }

        if (wardrobeData) {
          const itemsList: WardrobeItemDto[] = wardrobeData.items || [];
          setTotalItems(wardrobeData.total || 0);
          setRecentGarments(itemsList);
          const favs = itemsList
            .filter((i) => i.isFavorite)
            .map((i) => i.id);
          setFavoriteIds(favs);
        }

        if (outfitsData?.savedOutfits) {
          const savedList: DashboardSavedOutfitEntry[] = outfitsData.savedOutfits;
          setTotalSavedOutfits(savedList.length);
          setRecentOutfits(savedList.slice(0, 4));
        }
      } catch (err) {
        console.error("Dashboard data load error:", err);
      } finally {
        setLoading(false);
      }
    }

    loadDashboardData();
  }, []);

  const toggleFavorite = async (id: string) => {
    const isFavorite = !favoriteIds.includes(id);
    setActionError(null);
    try {
      const response = await fetch(`/api/wardrobe/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isFavorite }),
      });
      if (!response.ok) throw new Error("Could not update this favorite.");
      setFavoriteIds((previous) => [
        ...previous.filter((item) => item !== id),
        ...(isFavorite ? [id] : []),
      ]);
    } catch {
      setActionError("Could not update this favorite.");
    }
  };

  const toggleBookmark = async (id: string) => {
    setActionError(null);
    try {
      const response = await fetch(`/api/saved-outfits/${id}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Could not remove this saved outfit.");
      setRecentOutfits((previous) => previous.filter((entry) => entry.id !== id));
      setTotalSavedOutfits((previous) => Math.max(0, previous - 1));
    } catch {
      setActionError("Could not remove this saved outfit.");
    }
  };

  // Derived Today's Curation from real saved outfits or wardrobe items (Essembl feature)
  const todayOutfit = useMemo(() => {
    if (recentOutfits.length > 0) {
      const entry = recentOutfits[0];
      const outfit = entry.outfit;
      const pieces = (outfit?.items || []).map((it) => ({
        id: it.wardrobeItem?.id || it.wardrobeItemId,
        slot: it.slot,
        item: it.wardrobeItem?.name || "Garment",
        category: it.wardrobeItem?.category,
        color: it.wardrobeItem?.colorPrimary || "#292624",
        brand: it.wardrobeItem?.brand,
        imageUrl: it.wardrobeItem && wardrobeImageSrc(it.wardrobeItem),
      }));
      return {
        id: outfit?.id || entry.id,
        title: outfit?.title || "Harmonized Daily Ensemble",
        occasion: outfit?.occasion || "CASUAL_OUTING",
        formality: outfit?.formality || "SMART_CASUAL",
        compatibilityScore: outfit?.compatibilityScore ?? undefined,
        stylingTip: outfit?.stylingInstructions?.[0]?.instruction || outfit?.description || undefined,
        pieces,
      };
    } else if (recentGarments.length > 0) {
      const top = recentGarments.find((g) => g.category === "TOP") || recentGarments[0];
      const bottom = recentGarments.find((g) => g.category === "BOTTOM" && g.id !== top?.id) || recentGarments[1];
      const shoes = recentGarments.find((g) => g.category === "FOOTWEAR" && g.id !== top?.id && g.id !== bottom?.id) || recentGarments[2];
      const itemsToUse = Array.from(
        new Map([top, bottom, shoes].filter(Boolean).map((item) => [item.id, item])).values()
      );

      const pieces = itemsToUse.map((g, idx) => ({
        id: g.id,
        slot: g.category === "TOP" ? "TOP" : g.category === "BOTTOM" ? "BOTTOM" : g.category === "FOOTWEAR" ? "FOOTWEAR" : `PIECE_${idx + 1}`,
        item: g.name,
        category: g.category,
        color: g.colorPrimary || "#292624",
        brand: g.brand,
        imageUrl: wardrobeImageSrc(g),
      }));

      return {
        id: undefined,
        title: "Daily Wardrobe Rotation",
        occasion: "CASUAL_OUTING",
        formality: "SMART_CASUAL",
        stylingTip: "Pair your essential wardrobe pieces with balanced color harmony and intentional proportions.",
        pieces,
      };
    }
    return null;
  }, [recentOutfits, recentGarments]);

  return (
    <div className="space-y-10">
      {actionError && <p role="alert" className="text-sm text-destructive">{actionError}</p>}
      {/* Welcome Editorial Section */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-border/70">
        <div className="space-y-1.5">
          <span className="text-[10px] font-mono tracking-luxury uppercase text-muted-foreground block">
            Digital Wardrobe Operating System • StyleOS Studio
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl font-medium tracking-tight text-foreground">
            Welcome back, {userName}.
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground max-w-xl leading-relaxed">
            {totalItems > 0
              ? `Your digital wardrobe has ${totalItems} cataloged item${totalItems === 1 ? "" : "s"} ready for deterministic outfit synthesis.`
              : "Begin cataloging your wardrobe pieces to generate balanced, editorial outfit combinations."}
          </p>
        </div>

        {/* Quick Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          <Link href="/wardrobe?action=new"
            className={cn(buttonVariants({ variant: "default", size: "sm" }), "gap-2 text-xs")}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Garment</span>
          </Link>
          <Link href="/outfits"
            className={cn(buttonVariants({ variant: "secondary", size: "sm" }), "gap-2 text-xs")}
          >
            <Sparkles className="h-3.5 w-3.5 text-beige-600" />
            <span>Generate Fit</span>
          </Link>
          <Link href="/builder"
            className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-2 text-xs")}
          >
            <Sparkles className="h-3.5 w-3.5 text-stone-500" />
            <span>Custom Builder</span>
          </Link>
          <Link href="/studio"
            className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-2 text-xs")}
          >
            <Box className="h-3.5 w-3.5 text-beige-600" />
            <span>3D Studio</span>
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 space-y-3">
          <Loader2 className="h-6 w-6 animate-spin text-charcoal/60" />
          <p className="text-xs text-muted-foreground font-mono">Loading your wardrobe statistics...</p>
        </div>
      ) : (
        <>
          {/* Highlight: Daily Curation & Morning Ritual (Essembl reference) */}
          <OutfitOfTheDayCard outfit={todayOutfit} totalWardrobeCount={totalItems} />

          {/* Wardrobe Statistics Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              title="Total Clothing Items"
              value={String(totalItems)}
              subtitle="Digitally cataloged"
              trend={{ value: totalItems > 0 ? "Active Closet" : "Start cataloging", positive: totalItems > 0 }}
              icon={Shirt}
            />
            <StatCard
              title="Saved Outfits"
              value={String(totalSavedOutfits)}
              subtitle="Curated ensembles"
              trend={{ value: totalSavedOutfits > 0 ? "Bookmarked looks" : "None saved yet", positive: totalSavedOutfits > 0 }}
              icon={Sparkles}
            />
            <StatCard
              title="Harmonized Looks"
              value={totalItems >= 3 ? "Available" : "Requires 3+ items"}
              subtitle="Deterministic rules"
              trend={{ value: "100% deterministic", positive: true }}
              icon={Tag}
            />
            <StatCard
              title="Virtual Studio"
              value="Interactive 3D"
              subtitle="Male & Female rigs"
              trend={{ value: "WebGL ready", positive: true }}
              icon={TrendingUp}
            />
          </div>

          {/* Recently Added Items Reel */}
          <div className="space-y-4">
            <SectionHeader
              title="Recently Added to Wardrobe"
              subtitle="Your newest catalog additions with fabric, color, and formality attributes."
              eyebrow="Closet Catalog"
              action={
                <Link href="/wardrobe"
                  className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-1 text-xs")}
                >
                  <span>View Full Wardrobe ({totalItems})</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              }
            />

            {recentGarments.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                {recentGarments.map((garment) => (
                  <GarmentCard
                    key={garment.id}
                    {...garment}
                    imageUrl={wardrobeImageSrc(garment)}
                    isFavorite={favoriteIds.includes(garment.id)}
                    onFavoriteToggle={toggleFavorite}
                  />
                ))}
              </div>
            ) : (
              <EmptyState
                title="Your digital wardrobe is empty"
                description="Upload and catalog your tops, bottoms, shoes, and outerwear to unlock the outfit engine."
                icon={Shirt}
                actionLabel="Add Your First Garment"
                onAction={() => (window.location.href = "/wardrobe")}
              />
            )}
          </div>

          {/* Recently Generated / Saved Outfits */}
          <div className="space-y-4">
            <SectionHeader
              title="Curated Ensembles"
              subtitle="Combinations calculated through deterministic color harmony and silhouette tension rules."
              eyebrow="StyleOS Engine Output"
              action={
                <Link href="/outfits"
                  className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-1 text-xs")}
                >
                  <span>Open Styling Engine</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              }
            />

            {recentOutfits.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {recentOutfits.map((entry) => {
                  const outfit = entry.outfit;
                  const items = (outfit?.items || []).map((it) => ({
                    wardrobeItemId: it.wardrobeItemId,
                    slot: it.slot,
                    name: it.wardrobeItem?.name || "Garment",
                    category: it.wardrobeItem?.category || "TOP",
                    colorPrimary: it.wardrobeItem?.colorPrimary || "#292624",
                    imageUrl: it.wardrobeItem && wardrobeImageSrc(it.wardrobeItem),
                  }));

                  return (
                    <OutfitCard
                      key={entry.id}
                      id={entry.id}
                      outfitId={outfit.id}
                      title={outfit?.title || "Curated Ensemble"}
                      occasion={outfit?.occasion || "CASUAL_OUTING"}
                      formality={outfit?.formality || "SMART_CASUAL"}
                      compatibilityScore={outfit?.compatibilityScore}
                      items={items}
                      stylingTip={
                        outfit?.stylingInstructions?.[0]?.instruction ||
                        outfit?.description ||
                        "Balanced silhouette."
                      }
                      isSaved
                      onBookmarkToggle={() => toggleBookmark(entry.id)}
                    />
                  );
                })}
              </div>
            ) : (
              <EmptyState
                title="No saved outfits yet"
                description="Generate combinations using your wardrobe or craft custom looks in the Custom Outfit Builder."
                icon={Sparkles}
                actionLabel="Generate an Outfit"
                onAction={() => (window.location.href = "/outfits")}
              />
            )}
          </div>
        </>
      )}
    </div>
  );
}
