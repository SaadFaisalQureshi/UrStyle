import type { GenerateOutfitsInput } from "../validations/index.ts";
import type {
  GeneratedOutfitCandidate,
  OutfitCandidateSlot,
  OutfitGenerationResult,
} from "../types/index.ts";
import { ruleEvaluationEngine, RuleEvaluationEngine } from "./ruleEvaluationEngine.ts";
import { stylingInstructionService, StylingInstructionService } from "../../outfit-styling-engine/services/stylingInstructionService.ts";
import type { WardrobeItemDto, GarmentSlot } from "@/types";
import type { WardrobeRepository } from "@/modules/digital-wardrobe/repositories/wardrobeRepository";
import {
  GENERATION_TIME_BUDGET_MS,
  HEAVY_OUTERWEAR_MATERIALS,
  HEAVY_OUTERWEAR_SUBCATEGORIES,
  MAX_CANDIDATES_EVALUATED,
  OCCASIONS_MAP,
  PRUNE_PER_CATEGORY,
  SEASON_CLIMATE_MAP,
  STYLE_TYPES_MAP,
  type OccasionInput,
  type SeasonKey,
  type StyleInput,
} from "../constants/scoringWeights.ts";
import {
  normalizeOccasion,
  normalizeStyle,
} from "../constants/vocabulary.ts";

const PAGE_SIZE = 100;

const FORMALITY_SCALE: Record<string, number> = {
  CASUAL: 1,
  SMART_CASUAL: 2,
  BUSINESS_CASUAL: 3,
  BUSINESS_FORMAL: 4,
  BLACK_TIE: 5,
};

export class OutfitGenerationService {
  private readonly evaluator: RuleEvaluationEngine;
  private readonly stylingService: StylingInstructionService;
  private wardrobeRepo?: WardrobeRepository;

  constructor(
    evaluator: RuleEvaluationEngine = ruleEvaluationEngine,
    stylingService: StylingInstructionService = stylingInstructionService,
    wardrobeRepo?: WardrobeRepository
  ) {
    this.evaluator = evaluator;
    this.stylingService = stylingService;
    this.wardrobeRepo = wardrobeRepo;
  }

  private async getWardrobeRepo(): Promise<WardrobeRepository> {
    if (!this.wardrobeRepo) {
      const mod = await import("@/modules/digital-wardrobe/repositories/wardrobeRepository");
      this.wardrobeRepo = mod.wardrobeRepository;
    }
    return this.wardrobeRepo;
  }

  /**
   * Fetch all AVAILABLE items by paginating in PAGE_SIZE chunks so wardrobes
   * larger than 100 items are never silently truncated.
   */
  private async fetchAllAvailableItems(
    repo: WardrobeRepository,
    userId: string
  ): Promise<WardrobeItemDto[]> {
    const allItems: WardrobeItemDto[] = [];
    let offset = 0;

    while (true) {
      const { items } = await repo.findMany(userId, {
        status: "AVAILABLE",
        limit: PAGE_SIZE,
        offset,
        sortBy: "recently_added",
      });
      allItems.push(
        ...items.map(
          (item) =>
            ({
              ...item,
              fit: item.fit ?? "REGULAR",
            }) as unknown as WardrobeItemDto
        )
      );
      if (items.length < PAGE_SIZE) {
        break;
      }
      offset += PAGE_SIZE;
    }

    return allItems;
  }

  /**
   * Cheap O(1) per-item pre-score for search pruning:
   * evaluates occasion fit, style fit, season fit, and formality closeness.
   */
  private scoreIndividualItem(
    item: WardrobeItemDto,
    occasionKey: OccasionInput,
    styleKey: StyleInput,
    seasonKey: SeasonKey,
    requiredSet: Set<string>
  ): number {
    if (requiredSet.has(item.id)) {
      return 10.0; // Always retain explicitly required items
    }

    let score = 0;
    const itemOccasions = (item.occasions || []).map((o) => o.toUpperCase());
    if (itemOccasions.includes(occasionKey)) {
      score += 0.30;
    } else if (itemOccasions.includes("CASUAL_OUTING") || itemOccasions.length === 0) {
      score += 0.18;
    } else {
      score += 0.05;
    }

    const targetAesthetic = STYLE_TYPES_MAP[styleKey].aesthetic.toUpperCase();
    const itemStyle = (item.style || "SMART_CASUAL").toUpperCase();
    if (itemStyle === styleKey || itemStyle === targetAesthetic) {
      score += 0.25;
    } else {
      score += 0.10;
    }

    const seasonConfig = SEASON_CLIMATE_MAP[seasonKey];
    const itemSeasons = (item.seasonality || []).map((s) => s.toUpperCase());
    if (
      itemSeasons.includes(seasonKey) ||
      itemSeasons.includes("ALL_SEASON") ||
      itemSeasons.length === 0
    ) {
      score += 0.25;
    } else {
      score += 0.05;
    }

    if (item.category === "OUTERWEAR") {
      const mat = (item.material || "").toUpperCase();
      const isHeavy =
        (HEAVY_OUTERWEAR_MATERIALS as readonly string[]).includes(mat) ||
        (HEAVY_OUTERWEAR_SUBCATEGORIES as readonly string[]).includes(item.subCategory);
      if (isHeavy && seasonConfig.heavyOuterwearPenalty > 0) {
        score -= seasonConfig.heavyOuterwearPenalty;
      } else if (seasonConfig.encourageOuterwear) {
        score += 0.10;
      }
    }

    const targetFormality = FORMALITY_SCALE[OCCASIONS_MAP[occasionKey].formality] || 2;
    const itemFormality = FORMALITY_SCALE[item.formality] || 2;
    const formalityDiff = Math.abs(targetFormality - itemFormality);
    score += Math.max(0, 0.20 - formalityDiff * 0.06);

    return Number(score.toFixed(4));
  }

  private pruneCategory(
    items: WardrobeItemDto[],
    occasionKey: OccasionInput,
    styleKey: StyleInput,
    seasonKey: SeasonKey,
    requiredSet: Set<string>,
    limit: number = PRUNE_PER_CATEGORY
  ): WardrobeItemDto[] {
    return items
      .map((item) => ({
        item,
        score: this.scoreIndividualItem(item, occasionKey, styleKey, seasonKey, requiredSet),
      }))
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return a.item.id.localeCompare(b.item.id);
      })
      .slice(0, limit)
      .map((entry) => entry.item);
  }

  private resolveAccessorySlot(acc: WardrobeItemDto): GarmentSlot {
    const subLower = acc.subCategory.toLowerCase();
    if (acc.category === "EYEWEAR" || subLower.includes("glasses")) {
      return "FACE";
    }
    if (subLower.includes("hat") || subLower.includes("cap")) {
      return "HEAD";
    }
    if (subLower.includes("belt")) {
      return "ACCESSORY_PRIMARY";
    }
    return "WRIST";
  }

  /**
   * Deterministic combinatorial outfit generation algorithm
   * Follows strict fashion rules, pruned search, controlled variety,
   * and ZERO external AI calls.
   */
  async generateOutfits(
    userId: string,
    input: GenerateOutfitsInput
  ): Promise<OutfitGenerationResult> {
    const startTime = Date.now();

    // Validate & normalize occasion/style first (throws BadRequestError on unknown values)
    const occasionKey = this.normalizeOccasion(input.occasion);
    const styleKey = this.normalizeStyle(input.preferredStyle);
    const seasonKey: SeasonKey =
      (input.season.toUpperCase() as SeasonKey) in SEASON_CLIMATE_MAP
        ? (input.season.toUpperCase() as SeasonKey)
        : "ALL_SEASON";
    const seasonConfig = SEASON_CLIMATE_MAP[seasonKey];

    const repo = await this.getWardrobeRepo();
    const allItems = await this.fetchAllAvailableItems(repo, userId);

    const excludedSet = new Set(input.excludedItemIds || []);
    const requiredSet = new Set(input.requiredItemIds || []);

    const availableTops = allItems.filter(
      (i) => i.category === "TOP" && !excludedSet.has(i.id)
    );
    const availableBottoms = allItems.filter(
      (i) => i.category === "BOTTOM" && !excludedSet.has(i.id)
    );
    const availableFootwear = allItems.filter(
      (i) => i.category === "FOOTWEAR" && !excludedSet.has(i.id)
    );
    const availableOuterwear = allItems.filter(
      (i) => i.category === "OUTERWEAR" && !excludedSet.has(i.id)
    );
    const availableAccessories = allItems.filter(
      (i) =>
        ["ACCESSORY", "TIMEPIECE", "EYEWEAR", "BAG", "JEWELRY"].includes(i.category) &&
        !excludedSet.has(i.id)
    );

    if (allItems.length === 0) {
      return {
        outfits: [],
        totalGenerated: 0,
        evaluatedCandidates: 0,
        missingCategories: ["Tops", "Bottoms", "Footwear"],
        message: "Your wardrobe is currently empty. Please add clothing items (Tops, Bottoms, Footwear) to construct complete outfits.",
      };
    }

    const missingCategories: string[] = [];
    if (availableTops.length === 0) missingCategories.push("Tops");
    if (availableBottoms.length === 0) missingCategories.push("Bottoms");
    if (availableFootwear.length === 0) missingCategories.push("Footwear");

    if (missingCategories.length > 0) {
      return {
        outfits: [],
        totalGenerated: 0,
        evaluatedCandidates: 0,
        missingCategories,
        message: `Your wardrobe requires available pieces in: ${missingCategories.join(", ")} to construct complete outfits.`,
      };
    }

    // Prune each category to top N items by cheap per-item score (deterministic tiebreak by id)
    const prunedTops = this.pruneCategory(availableTops, occasionKey, styleKey, seasonKey, requiredSet);
    const prunedBottoms = this.pruneCategory(availableBottoms, occasionKey, styleKey, seasonKey, requiredSet);
    const prunedFootwear = this.pruneCategory(availableFootwear, occasionKey, styleKey, seasonKey, requiredSet);
    const prunedOuterwear = this.pruneCategory(availableOuterwear, occasionKey, styleKey, seasonKey, requiredSet);
    const prunedAccessories = this.pruneCategory(availableAccessories, occasionKey, styleKey, seasonKey, requiredSet);

    const candidatePool: Array<{
      items: OutfitCandidateSlot[];
      signature: string;
      score: ReturnType<RuleEvaluationEngine["scoreOutfit"]>;
    }> = [];

    let evaluatedCandidates = 0;
    let budgetExceeded = false;
    let trioIndex = 0;

    const isBudgetExceeded = () =>
      evaluatedCandidates >= MAX_CANDIDATES_EVALUATED ||
      Date.now() - startTime >= GENERATION_TIME_BUDGET_MS;

    outerLoop: for (const top of prunedTops) {
      for (const bottom of prunedBottoms) {
        for (const shoes of prunedFootwear) {
          if (isBudgetExceeded()) {
            budgetExceeded = true;
            break outerLoop;
          }

          const baseSlots: OutfitCandidateSlot[] = [
            { slot: "INNER_TOP" as GarmentSlot, item: top, layerIndex: 0 },
            { slot: "BOTTOM" as GarmentSlot, item: bottom, layerIndex: 0 },
            { slot: "FOOTWEAR" as GarmentSlot, item: shoes, layerIndex: 0 },
          ];

          evaluatedCandidates++;
          const baseScore = this.evaluator.scoreOutfit(
            baseSlots.map((s) => s.item),
            occasionKey,
            styleKey,
            seasonKey,
            input.optionalColorPreference
          );

          if (baseScore.compositeScore >= 0.65) {
            candidatePool.push({
              items: baseSlots,
              signature: [top.id, bottom.id, shoes.id].sort().join("-"),
              score: baseScore,
            });
          }

          // Template B: Layered with Outerwear (climate-governed; rotated for variety)
          if (prunedOuterwear.length > 0 && seasonConfig.allowOuterwear) {
            const outerLimit = Math.min(prunedOuterwear.length, 3);
            for (let k = 0; k < outerLimit; k++) {
              if (isBudgetExceeded()) {
                budgetExceeded = true;
                break outerLoop;
              }
              const outer = prunedOuterwear[(trioIndex + k) % prunedOuterwear.length];
              const layeredSlots: OutfitCandidateSlot[] = [
                ...baseSlots,
                { slot: "OUTER_TOP" as GarmentSlot, item: outer, layerIndex: 1 },
              ];

              evaluatedCandidates++;
              const layeredScore = this.evaluator.scoreOutfit(
                layeredSlots.map((s) => s.item),
                occasionKey,
                styleKey,
                seasonKey,
                input.optionalColorPreference
              );

              if (layeredScore.compositeScore >= 0.68) {
                candidatePool.push({
                  items: layeredSlots,
                  signature: [top.id, bottom.id, shoes.id, outer.id].sort().join("-"),
                  score: layeredScore,
                });
              }
            }
          }

          // Template C: Accessorized (scored + rotated across trios for variety)
          if (prunedAccessories.length > 0) {
            const accLimit = Math.min(prunedAccessories.length, 3);
            for (let k = 0; k < accLimit; k++) {
              if (isBudgetExceeded()) {
                budgetExceeded = true;
                break outerLoop;
              }
              const acc = prunedAccessories[(trioIndex + k) % prunedAccessories.length];
              const accessorizedSlots: OutfitCandidateSlot[] = [
                ...baseSlots,
                { slot: this.resolveAccessorySlot(acc), item: acc, layerIndex: 0 },
              ];

              evaluatedCandidates++;
              const accScore = this.evaluator.scoreOutfit(
                accessorizedSlots.map((s) => s.item),
                occasionKey,
                styleKey,
                seasonKey,
                input.optionalColorPreference
              );

              if (accScore.compositeScore >= 0.68) {
                candidatePool.push({
                  items: accessorizedSlots,
                  signature: [top.id, bottom.id, shoes.id, acc.id].sort().join("-"),
                  score: accScore,
                });
              }
            }
          }

          trioIndex++;
        }
      }
    }

    if (candidatePool.length === 0) {
      return {
        outfits: [],
        totalGenerated: 0,
        evaluatedCandidates,
        budgetExceeded,
        message: "No compatible outfit combinations met the harmony threshold. Try adding more versatile neutral pieces or adjusting the occasion/season.",
      };
    }

    // Deduplicate by unique garment signature
    const uniqueMap = new Map<string, (typeof candidatePool)[0]>();
    for (const c of candidatePool) {
      if (input.requiredItemIds?.some((id) => !c.items.some((slot) => slot.item.id === id))) continue;
      const existing = uniqueMap.get(c.signature);
      if (!existing || c.score.compositeScore > existing.score.compositeScore) {
        uniqueMap.set(c.signature, c);
      }
    }

    const recentIds = new Set(input.excludeRecentlyGeneratedOutfits ? input.recentOutfitIds : []);
    const uniqueCandidates = Array.from(uniqueMap.values())
      .filter((candidate) => !recentIds.has(`gen-${candidate.signature}`));

    // Deterministic sort: descending compositeScore, tiebreak by sorted item signature
    uniqueCandidates.sort((a, b) => {
      if (b.score.compositeScore !== a.score.compositeScore) {
        return b.score.compositeScore - a.score.compositeScore;
      }
      return a.signature.localeCompare(b.signature);
    });

    // Controlled Diversity & Frequency Suppression
    const selected: typeof uniqueCandidates = [];
    const usedItemCounts: Record<string, number> = {};

    for (const cand of uniqueCandidates) {
      if (selected.length >= input.numberOfOutfits) break;

      const candItemIds = cand.items.map((s) => s.item.id);
      const maxFrequency = Math.max(...candItemIds.map((id) => usedItemCounts[id] || 0), 0);

      if (maxFrequency < 2 || uniqueCandidates.length <= input.numberOfOutfits * 2) {
        selected.push(cand);
        candItemIds.forEach((id) => {
          usedItemCounts[id] = (usedItemCounts[id] || 0) + 1;
        });
      }
    }

    for (const cand of uniqueCandidates) {
      if (selected.length >= input.numberOfOutfits) break;
      if (!selected.includes(cand)) {
        selected.push(cand);
      }
    }

    // Attach Styling Advice and Construct Full Outfits
    const finalOutfits: GeneratedOutfitCandidate[] = selected.map((cand, idx) => {
      const itemsList = cand.items.map((s) => s.item);
      const stylingAdvice = this.stylingService.generateDetailedStyling(
        itemsList,
        cand.items[0]?.item.formality || "SMART_CASUAL",
        input.occasion
      );

      const colorPalette = Array.from(new Set(itemsList.map((i) => i.colorPrimary)));
      const topName = cand.items.find((s) => s.slot === "INNER_TOP")?.item.name || "Top";
      const bottomName = cand.items.find((s) => s.slot === "BOTTOM")?.item.name || "Bottom";

      const title = this.generateOutfitTitle(input.occasion, input.preferredStyle, topName, bottomName, idx);
      const description = `Curated for ${input.occasion.toLowerCase().replace("_", " ")}: ${topName} paired with ${bottomName}.`;

      return {
        id: `gen-${cand.signature}`,
        title,
        description,
        occasion: input.occasion,
        styleLabel: input.preferredStyle.replace("_", " "),
        season: input.season,
        items: cand.items,
        colorPalette,
        score: cand.score,
        stylingAdvice,
        ruleTags: [
          cand.score.breakdown.colorMatch,
          cand.score.breakdown.styleBalance,
          cand.score.breakdown.formalityVariance,
        ],
      };
    });

    return {
      outfits: finalOutfits,
      totalGenerated: finalOutfits.length,
      evaluatedCandidates,
      budgetExceeded,
      message: finalOutfits.length
        ? `Successfully synthesized ${finalOutfits.length} tailored outfit combination${finalOutfits.length > 1 ? "s" : ""}.`
        : (uniqueMap.size > 0
          ? "No new looks matched. Turn off recent outfit exclusion to see the previous looks."
          : "No combination included all required pieces."),
    };
  }

  private normalizeOccasion(occ: string): OccasionInput {
    return normalizeOccasion(occ);
  }

  private normalizeStyle(sty: string): StyleInput {
    return normalizeStyle(sty);
  }

  private generateOutfitTitle(
    occasion: string,
    style: string,
    topName: string,
    bottomName: string,
    index: number
  ): string {
    const cleanOccasion = occasion.replace("_", " ");
    const cleanStyle = style.replace("_", " ");

    const formats = [
      `${cleanStyle} ${cleanOccasion} Ensemble`,
      `Tailored ${cleanOccasion} Pairing`,
      `${cleanStyle} Architecture`,
      `Refined ${topName} Look`,
    ];

    return formats[index % formats.length];
  }
}

export const outfitGenerationService = new OutfitGenerationService();
