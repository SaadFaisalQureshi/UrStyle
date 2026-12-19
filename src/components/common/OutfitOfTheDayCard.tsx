"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Sparkles,
  Box,
  Check,
  ArrowRight,
  Shirt,
  Calendar,
  Layers,
  Wand2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { localCalendarDate } from "@/lib/calendarDate";

export interface TodayOutfitPiece {
  id?: string;
  slot: string;
  item: string;
  category?: string;
  color: string;
  brand?: string | null;
  imageUrl?: string | null;
}

export interface OutfitOfTheDayCardProps {
  outfit?: {
    id?: string;
    title: string;
    occasion: string;
    formality: string;
    compatibilityScore?: number;
    stylingTip?: string;
    pieces: TodayOutfitPiece[];
  } | null;
  totalWardrobeCount?: number;
  className?: string;
  onLogWear?: (outfitId?: string) => Promise<void> | void;
}

export function OutfitOfTheDayCard({
  outfit,
  totalWardrobeCount = 0,
  className,
  onLogWear,
}: OutfitOfTheDayCardProps) {
  const [isLoggedAsWorn, setIsLoggedAsWorn] = useState(false);
  const [isLogging, setIsLogging] = useState(false);
  const [wearError, setWearError] = useState<string | null>(null);
  const outfitId = outfit?.id;
  const today = localCalendarDate(new Date());

  useEffect(() => {
    setIsLoggedAsWorn(false);
    setWearError(null);
    if (!outfitId) return;
    const controller = new AbortController();
    const range = new URLSearchParams({
      start: `${today}T00:00:00.000Z`,
      end: `${today}T23:59:59.999Z`,
    });
    fetch(`/api/calendar?${range}`, { signal: controller.signal })
      .then((response) => response.ok ? response.json() : null)
      .then((data: { entries?: Array<{ outfitId: string; isWorn: boolean }> } | null) => {
        if (data?.entries?.some((entry) => entry.outfitId === outfitId && entry.isWorn)) {
          setIsLoggedAsWorn(true);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [outfitId, today]);

  // Fallback default heuristic if none specified
  const stylingTip =
    outfit?.stylingTip ||
    "Maintain balanced proportions: pair a relaxed silhouette on top with clean, structured trousers for an effortlessly tailored profile.";

  const pieces = outfit?.pieces || [];
  const scorePct = outfit?.compatibilityScore == null
    ? null
    : Math.round(outfit.compatibilityScore * 100);

  const itemIds = pieces
    .map((p) => p.id)
    .filter(Boolean)
    .join(",");

  const studioUrl = itemIds
    ? `/studio?items=${encodeURIComponent(itemIds)}${outfit?.id ? `&outfitId=${encodeURIComponent(outfit.id)}` : ""}`
    : outfit?.id
    ? `/studio?outfitId=${encodeURIComponent(outfit.id)}`
    : "/studio";

  const handleMarkWorn = async () => {
    if (isLoggedAsWorn || isLogging) return;
    setIsLogging(true);
    setWearError(null);
    try {
      if (onLogWear) {
        await onLogWear(outfit?.id);
      } else if (outfit?.id) {
        // Record in calendar directly
        const response = await fetch("/api/calendar/worn", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            outfitId: outfit.id,
            date: today,
          }),
        });
        if (response.status === 409) {
          setWearError("Open the calendar to choose which entry to mark as worn.");
          return;
        }
        if (!response.ok) throw new Error("Could not log this outfit.");
      }
      setIsLoggedAsWorn(true);
    } catch (err) {
      setWearError("Could not log this outfit. Please try again.");
    } finally {
      setIsLogging(false);
    }
  };

  // If user has no wardrobe items at all, show an inspiring activator
  if (totalWardrobeCount === 0 && !outfit) {
    return (
      <div
        className={cn(
          "relative rounded-2xl border border-border/90 bg-gradient-to-br from-card via-atelier-50/60 to-atelier-100/40 p-6 sm:p-8 shadow-card overflow-hidden",
          className
        )}
      >
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <div className="flex items-center gap-2">
              <Badge variant="beige" className="text-[10px]">
                Today&apos;s Curation
              </Badge>
            </div>
            <h3 className="font-serif text-2xl sm:text-3xl font-medium tracking-tight text-foreground">
              Your Daily Look Is Waiting
            </h3>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Add your first wardrobe pieces to start putting together daily looks.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <Link href="/wardrobe?action=new"
              className={cn(buttonVariants({ variant: "default", size: "sm" }), "gap-2 text-xs")}
            >
              <Shirt className="h-3.5 w-3.5" />
              <span>Digitize First Item</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "relative rounded-2xl border border-border/90 bg-card p-6 sm:p-8 shadow-card overflow-hidden transition-all duration-300 hover:border-charcoal/30",
        className
      )}
    >
      {/* Editorial Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-border/60">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant="beige" className="text-[10px]">
              Today&apos;s Curation
            </Badge>
            {outfit?.occasion && (
              <span className="text-[10px] font-mono tracking-luxury uppercase text-muted-foreground hidden sm:inline-block">
                • {outfit.occasion.replace("_", " ")}
              </span>
            )}
          </div>
          <h3 className="font-serif text-2xl sm:text-3xl font-medium tracking-tight text-foreground pt-1">
            {outfit?.title || "Harmonized Daily Ensemble"}
          </h3>
        </div>

        {scorePct !== null && (
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-beige-100 border border-beige-300 text-charcoal shadow-subtle shrink-0">
            <Sparkles className="h-3.5 w-3.5 text-beige-600" />
            <span className="text-xs font-mono font-medium">{scorePct}% Harmony Match</span>
          </div>
        )}
      </div>

      {/* Main Grid: Visual Garment Preview & Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 py-6">
        {/* Left: Garment Pieces with Images/Cards */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono tracking-luxury uppercase text-muted-foreground block">
              Curated Wardrobe Stack ({pieces.length} pieces)
            </span>
            <span className="text-[10px] font-mono text-muted-foreground">
              {outfit?.formality ? outfit.formality.replace("_", " ") : "Smart Casual"}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {pieces.map((piece, idx) => (
              <div
                key={idx}
                className="group relative rounded-xl bg-atelier-100/70 border border-border/70 overflow-hidden space-y-2 hover:border-charcoal/30 transition-all duration-300 flex flex-col justify-between"
              >
                {/* Visual Garment Image Stage */}
                <div className="relative aspect-square w-full bg-card/60 flex items-center justify-center overflow-hidden border-b border-border/60">
                  {piece.imageUrl ? (
                    <img
                      src={piece.imageUrl}
                      alt={piece.item}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div
                      className="h-10 w-10 rounded-xl flex items-center justify-center shadow-subtle border border-border/50"
                      style={{
                        backgroundColor: piece.color.startsWith("#") ? piece.color : "#2B2825",
                      }}
                    >
                      <Shirt className="h-5 w-5 text-white/90" />
                    </div>
                  )}

                  <span className="absolute top-1.5 left-1.5 text-[8px] font-mono uppercase px-1.5 py-0.5 rounded bg-card/90 border border-border/60 text-muted-foreground backdrop-blur-xs">
                    {piece.slot.replace("INNER_", "").replace("OUTER_", "")}
                  </span>
                </div>

                {/* Metadata */}
                <div className="p-2.5 pt-0 space-y-0.5">
                  <h5 className="text-xs font-medium text-foreground truncate group-hover:text-charcoal transition-colors">
                    {piece.item}
                  </h5>
                  <p className="text-[10px] text-muted-foreground font-mono truncate">
                    {piece.brand || piece.category || "Curated"}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* Micro-Styling Heuristic Box */}
          <div className="p-4 rounded-xl bg-atelier-50/90 border border-border/70 flex items-start gap-3">
            <div className="h-2 w-2 rounded-full bg-beige-500 mt-1.5 shrink-0" />
            <div className="space-y-0.5 text-xs">
              <span className="font-medium text-charcoal">Daily Sartorial Heuristic:</span>
              <p className="text-muted-foreground leading-relaxed">{stylingTip}</p>
            </div>
          </div>
        </div>

        {/* Right: Actions & 3D Studio Deep Link */}
        <div className="flex flex-col justify-between p-5 rounded-xl bg-atelier-100/60 border border-border/70 space-y-4">
          <div className="space-y-2">
            <span className="text-[10px] font-mono tracking-luxury uppercase text-muted-foreground block">
              3D Interactive Fitting Room
            </span>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Visualize this complete combination draped on your personalized 3D avatar with 360° studio rotation and natural material shaders.
            </p>
          </div>

          <div className="space-y-2 pt-2">
            <Link href={studioUrl}
              className={cn(buttonVariants({ variant: "default" }), "w-full block w-full gap-2 text-xs bg-charcoal text-cream hover:bg-charcoal/90")}
            >
              <Box className="h-3.5 w-3.5 text-beige-300" />
              <span>Launch in 3D Studio</span>
              <ArrowRight className="h-3.5 w-3.5 ml-auto text-beige-300" />
            </Link>

            {(onLogWear || outfit?.id) && (
              <Button
                onClick={handleMarkWorn}
                disabled={isLogging || isLoggedAsWorn}
                variant={isLoggedAsWorn ? "secondary" : "outline"}
                className="w-full gap-2 text-xs border-border"
              >
                <Check className={cn("h-3.5 w-3.5", isLoggedAsWorn && "text-emerald-700 font-bold")} />
                <span>{isLoggedAsWorn ? "Logged in Calendar" : "Mark as Worn Today"}</span>
              </Button>
            )}
            {wearError && <p role="alert" className="text-xs text-destructive">{wearError}</p>}

            <Link href="/outfits"
              className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "w-full block w-full gap-1.5 text-[11px] text-muted-foreground hover:text-foreground")}
            >
              <Wand2 className="h-3 w-3" />
              <span>Generate Alternative Outfits</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
