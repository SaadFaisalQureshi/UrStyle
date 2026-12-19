"use client";

import React from "react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Sparkles, Box, Bookmark, ArrowUpRight, Shirt } from "lucide-react";
import { cn } from "@/lib/utils";

export interface OutfitCardProps {
  id: string;
  outfitId?: string;
  title: string;
  occasion: string;
  formality: string;
  season?: string;
  compatibilityScore?: number | null;
  items: Array<{
    id?: string;
    wardrobeItemId?: string;
    slot: string;
    name: string;
    category: string;
    colorPrimary?: string;
    imageUrl?: string;
  }>;
  stylingTip?: string | null;
  isSaved?: boolean;
  onBookmarkToggle?: (id: string) => void;
  className?: string;
}

export function OutfitCard({
  id,
  outfitId,
  title,
  occasion,
  formality,
  compatibilityScore,
  items,
  stylingTip,
  isSaved = false,
  onBookmarkToggle,
  className,
}: OutfitCardProps) {
  // Construct deep link query param for 3D studio
  const itemIds = items
    .map((i) => i.wardrobeItemId || i.id)
    .filter(Boolean)
    .join(",");

  const studioUrl = outfitId
    ? `/studio?outfitId=${encodeURIComponent(outfitId)}`
    : itemIds ? `/studio?items=${encodeURIComponent(itemIds)}` : "/studio";

  const scorePct = compatibilityScore == null ? null : Math.round(compatibilityScore * 100);

  return (
    <div
      className={cn(
        "group relative flex flex-col rounded-2xl border border-border/80 bg-card overflow-hidden shadow-subtle hover:shadow-card hover:border-charcoal/30 transition-all duration-300",
        className
      )}
    >
      {/* Top Header */}
      <div className="p-5 border-b border-border/50 flex items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-mono tracking-widest uppercase text-muted-foreground">
              {occasion.replace("_", " ")}
            </span>
            <span className="text-border">•</span>
            <span className="text-[10px] font-mono tracking-widest uppercase text-muted-foreground">
              {formality.replace("_", " ")}
            </span>
          </div>
          <h4 className="font-serif text-lg font-medium text-foreground tracking-tight group-hover:text-charcoal transition-colors">
            {title}
          </h4>
        </div>

        {/* Harmony Score Badge */}
        {scorePct !== null && (
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-beige-100 border border-beige-300 text-charcoal shrink-0 shadow-subtle">
            <Sparkles className="h-3 w-3 text-beige-600" />
            <span className="text-xs font-mono font-semibold">{scorePct}%</span>
          </div>
        )}
      </div>

      {/* Visual Garment Collage Stage (Essembl Style) */}
      <div className="px-5 pt-4">
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
          {items.slice(0, 4).map((item, idx) => (
            <div
              key={idx}
              className="group/item relative aspect-[4/5] rounded-xl bg-atelier-100/70 border border-border/70 overflow-hidden flex flex-col items-center justify-center shadow-subtle hover:border-charcoal/30 transition-all"
            >
              {item.imageUrl ? (
                <img
                  src={item.imageUrl}
                  alt={item.name}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover/item:scale-105"
                />
              ) : (
                <div
                  className="h-9 w-9 rounded-xl flex items-center justify-center shadow-subtle border border-border/60"
                  style={{ backgroundColor: item.colorPrimary || "#292624" }}
                >
                  <Shirt className="h-4 w-4 text-white/90" />
                </div>
              )}

              <div className="absolute bottom-1 inset-x-1">
                <span className="text-[8px] font-mono uppercase px-1 py-0.5 rounded bg-card/95 border border-border/60 text-muted-foreground truncate block text-center backdrop-blur-xs">
                  {item.slot.replace("INNER_", "").replace("OUTER_", "")}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Garments Visual Stack & Details */}
      <div className="p-5 space-y-3 flex-1 flex flex-col justify-between">
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5 pt-1">
            {items.map((item, idx) => (
              <div
                key={idx}
                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-atelier-100/80 border border-border/70 text-[11px] text-charcoal font-medium"
              >
                {item.colorPrimary && (
                  <span
                    className="h-2 w-2 rounded-full border border-border/60 shrink-0"
                    style={{ backgroundColor: item.colorPrimary }}
                  />
                )}
                <span className="truncate max-w-[110px]">{item.name}</span>
              </div>
            ))}
          </div>

          {stylingTip && (
            <div className="p-3 rounded-lg bg-atelier-50/90 border border-border/60 text-xs text-muted-foreground leading-relaxed">
              <span className="font-medium text-charcoal">Styling Note: </span>
              {stylingTip}
            </div>
          )}
        </div>

        {/* Actions Footer */}
        <div className="pt-4 border-t border-border/50 flex items-center justify-between gap-3 mt-auto">
          <button
            onClick={() => onBookmarkToggle?.(id)}
            className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-charcoal transition-colors py-1"
          >
            <Bookmark className={cn("h-3.5 w-3.5 transition-colors", isSaved ? "fill-charcoal text-charcoal" : "")} />
            <span>{isSaved ? "Saved" : "Save look"}</span>
          </button>

          <Link href={studioUrl} className={buttonVariants({
            variant: "outline", size: "sm",
            className: "gap-1.5 text-xs font-medium border-border hover:border-charcoal/40 shadow-subtle",
          })}>
            <Box className="h-3.5 w-3.5 text-beige-600" />
            <span>Virtual Studio</span>
            <ArrowUpRight className="h-3 w-3 text-muted-foreground" />
          </Link>
        </div>
      </div>
    </div>
  );
}
