import test from "node:test";
import assert from "node:assert/strict";

import { colorCompatibilityService } from "../src/modules/outfit-generation-engine/services/colorCompatibilityService.ts";
import { ruleEvaluationEngine } from "../src/modules/outfit-generation-engine/services/ruleEvaluationEngine.ts";
import { stylingInstructionService } from "../src/modules/outfit-styling-engine/services/stylingInstructionService.ts";
import { OutfitGenerationService } from "../src/modules/outfit-generation-engine/services/outfitGenerationService.ts";
import {
  DEFAULT_SCORING_WEIGHTS,
  MAX_CANDIDATES_EVALUATED,
} from "../src/modules/outfit-generation-engine/constants/scoringWeights.ts";
import {
  OCCASION_VOCABULARY,
  STYLE_VOCABULARY,
  normalizeOccasion,
  normalizeStyle,
} from "../src/modules/outfit-generation-engine/constants/vocabulary.ts";
import { GenerateOutfitsInputSchema } from "../src/modules/outfit-generation-engine/validations/index.ts";
import { BadRequestError } from "../src/lib/apiErrorCore.ts";
import type { WardrobeItemDto } from "../src/types/index.ts";

// Helper to create mock wardrobe items
function createMockItem(overrides: Partial<WardrobeItemDto>): WardrobeItemDto {
  return {
    id: overrides.id || `mock-${Math.random().toString(36).substring(2, 7)}`,
    userId: "test-user-uuid",
    name: overrides.name || "Mock Item",
    category: overrides.category || "TOP",
    subCategory: overrides.subCategory || "T-shirts",
    brand: overrides.brand || "Acne Studios",
    size: overrides.size || "M",
    colorPrimary: overrides.colorPrimary || "#181716", // Noir
    colorSecondary: overrides.colorSecondary || null,
    pattern: overrides.pattern || "SOLID",
    material: overrides.material || "COTTON",
    fit: overrides.fit || "REGULAR",
    style: overrides.style || "SMART_CASUAL",
    formality: overrides.formality || "CASUAL",
    seasonality: overrides.seasonality || ["ALL_SEASON"],
    weatherSuitability: overrides.weatherSuitability || ["MILD"],
    occasions: overrides.occasions || ["CASUAL_OUTING"],
    status: overrides.status || "AVAILABLE",
    imageUrl: overrides.imageUrl || null,
    thumbnailUrl: overrides.thumbnailUrl || null,
    storagePath: overrides.storagePath || null,
    isFavorite: overrides.isFavorite || false,
    wearCount: overrides.wearCount || 0,
    lastWornAt: overrides.lastWornAt || null,
    purchasePrice: overrides.purchasePrice || 120,
    notes: overrides.notes || null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

// -----------------------------------------------------------------------------
// 1. Color Compatibility Tests
// -----------------------------------------------------------------------------
test("Generation uses wardrobe pieces for all four styles and excludes recently shown looks", async () => {
  const items = [
    createMockItem({ id: "shirt", category: "TOP", subCategory: "Shirts" }),
    createMockItem({ id: "trousers", category: "BOTTOM", subCategory: "Trousers" }),
    createMockItem({ id: "loafers", category: "FOOTWEAR", subCategory: "Loafers" }),
  ];
  const repository = { findMany: async () => ({ items, total: items.length }) };
  const generator = new OutfitGenerationService(
    ruleEvaluationEngine, stylingInstructionService,
    repository as unknown as ConstructorParameters<typeof OutfitGenerationService>[2],
  );
  for (const preferredStyle of ["CASUAL", "SMART_CASUAL", "BUSINESS_CASUAL", "BUSINESS_FORMAL"]) {
    const input = GenerateOutfitsInputSchema.parse({ preferredStyle });
    const result = await generator.generateOutfits("test-user-uuid", input);
    assert.equal(result.outfits.length, 1);
    assert.deepEqual(result.outfits[0].items.map(({ item }) => item.id).sort(), ["loafers", "shirt", "trousers"]);
    const excluded = await generator.generateOutfits("test-user-uuid", {
      ...input, recentOutfitIds: [result.outfits[0].id],
    });
    assert.equal(excluded.outfits.length, 0);
  }
});

test("Color Compatibility: All neutrals yield high minimalist score", () => {
  // Charcoal (#292624), Ivory (#F5F2EB), Flannel Grey (#4A4642)
  const score = colorCompatibilityService.evaluateColors(["#292624", "#F5F2EB", "#4A4642"]);
  assert.ok(score >= 0.90, `Expected score >= 0.90, got ${score}`);
});

test("Color Compatibility: Neutral base + Single hero accent yields high score", () => {
  // Charcoal (#292624), Ivory (#F5F2EB), Deep Terracotta (#8C4F3B)
  const score = colorCompatibilityService.evaluateColors(["#292624", "#F5F2EB", "#8C4F3B"]);
  assert.ok(score >= 0.88, `Expected score >= 0.88, got ${score}`);
});

test("Color Compatibility: 4+ clashing saturated non-neutrals receive heavy penalty", () => {
  // Bright Red (#FF0000), Bright Green (#00FF00), Bright Purple (#800080), Bright Orange (#FFA500)
  const score = colorCompatibilityService.evaluateColors(["#FF0000", "#00FF00", "#800080", "#FFA500"]);
  assert.ok(score <= 0.60, `Expected penalty score <= 0.60, got ${score}`);
});

test("Color Compatibility: User preferred color provides matching bonus", () => {
  const withoutPref = colorCompatibilityService.evaluateColors(["#292624", "#1E2A38"]);
  const withPref = colorCompatibilityService.evaluateColors(["#292624", "#1E2A38"], "#1E2A38");
  assert.ok(withPref >= withoutPref, `Expected preferred color bonus (${withPref} >= ${withoutPref})`);
});

// -----------------------------------------------------------------------------
// 2. Rule Evaluation Engine Tests
// -----------------------------------------------------------------------------
test("Rule Evaluation: Configurable scoring weights sum to 1.0", () => {
  const sum =
    DEFAULT_SCORING_WEIGHTS.colorCompatibility +
    DEFAULT_SCORING_WEIGHTS.styleConsistency +
    DEFAULT_SCORING_WEIGHTS.occasionSuitability +
    DEFAULT_SCORING_WEIGHTS.formalityCompatibility +
    DEFAULT_SCORING_WEIGHTS.seasonSuitability +
    DEFAULT_SCORING_WEIGHTS.patternCompatibility;
  assert.equal(Math.round(sum * 100) / 100, 1.0);
});

test("Rule Evaluation: Pattern compatibility favors solid anchor + statement piece", () => {
  const topSolid = createMockItem({ pattern: "SOLID" });
  const bottomPlaid = createMockItem({ pattern: "CHECKERED", category: "BOTTOM" });
  const shoesSolid = createMockItem({ pattern: "SOLID", category: "FOOTWEAR" });

  const res = ruleEvaluationEngine.evaluatePatternCompatibility([topSolid, bottomPlaid, shoesSolid]);
  assert.ok(res.score >= 0.90, `Expected score >= 0.90 for single statement pattern, got ${res.score}`);
});

test("Rule Evaluation: Formality clash (Formal Oxford shoes + Lounge joggers) heavily penalized", () => {
  const formalShoes = createMockItem({
    category: "FOOTWEAR",
    subCategory: "Formal shoes",
    formality: "BUSINESS_FORMAL",
    style: "CLASSIC_TAILORING",
  });
  const joggers = createMockItem({
    category: "BOTTOM",
    subCategory: "Joggers",
    formality: "CASUAL",
    style: "ATHLEISURE",
  });
  const top = createMockItem({ category: "TOP", formality: "CASUAL" });

  const styleRes = ruleEvaluationEngine.evaluateStyleConsistency([top, joggers, formalShoes]);
  assert.ok(styleRes.score <= 0.35, `Expected severe clash penalty <= 0.35, got ${styleRes.score}`);
});

test("Rule Evaluation: Summer climate penalizes heavy wool outerwear", () => {
  const heavyCoat = createMockItem({
    category: "OUTERWEAR",
    subCategory: "Coats",
    material: "WOOL",
    seasonality: ["WINTER"],
  });
  const top = createMockItem({ category: "TOP", seasonality: ["SUMMER"] });
  const bottom = createMockItem({ category: "BOTTOM", seasonality: ["SUMMER"] });

  const res = ruleEvaluationEngine.evaluateSeasonSuitability([top, bottom, heavyCoat], "SUMMER");
  assert.ok(res.score <= 0.30, `Expected seasonal incompatibility penalty <= 0.30, got ${res.score}`);
});

// -----------------------------------------------------------------------------
// 3. Styling Instruction Service Tests
// -----------------------------------------------------------------------------
test("Styling Instructions: Recommends French tuck and sleeve roll for Smart Casual shirts", () => {
  const shirt = createMockItem({
    category: "TOP",
    subCategory: "Shirts",
    formality: "SMART_CASUAL",
  });
  const chinos = createMockItem({
    category: "BOTTOM",
    subCategory: "Chinos",
    formality: "SMART_CASUAL",
  });
  const loafers = createMockItem({
    category: "FOOTWEAR",
    subCategory: "Loafers",
    formality: "SMART_CASUAL",
  });

  const advice = stylingInstructionService.generateDetailedStyling([shirt, chinos, loafers], "SMART_CASUAL", "DATE");

  assert.ok(advice.shirtTuck.toLowerCase().includes("tuck"));
  assert.ok(advice.sleeveStyling.toLowerCase().includes("roll"));
  assert.ok(advice.footwearPairing.toLowerCase().includes("no-show"));
});

// -----------------------------------------------------------------------------
// 4. Outfit Generation Engine: Missing Categories & Independence
// -----------------------------------------------------------------------------
test("Outfit Generation: Explains missing essential categories when wardrobe is incomplete", async () => {
  // Mock repository with only Tops and Bottoms (No footwear)
  const mockRepo = {
    findMany: async () => ({
      items: [
        createMockItem({ category: "TOP", subCategory: "T-shirts" }),
        createMockItem({ category: "BOTTOM", subCategory: "Jeans" }),
      ],
      total: 2,
    }),
  } as any;

  const engine = new OutfitGenerationService(ruleEvaluationEngine, stylingInstructionService, mockRepo);
  const result = await engine.generateOutfits("user-1", {
    occasion: "CASUAL_OUTING",
    preferredStyle: "CASUAL",
    season: "ALL_SEASON",
    numberOfOutfits: 4,
    excludeRecentlyGeneratedOutfits: true,
  });

  assert.equal(result.outfits.length, 0);
  assert.ok(result.missingCategories?.includes("Footwear"));
  assert.ok(result.message?.includes("Footwear"));
});

test("Outfit Generation: Successfully synthesizes outfits independent of 3D asset mappings", async () => {
  // Mock repository with complete available wardrobe (none have 3D mappings)
  const mockRepo = {
    findMany: async () => ({
      items: [
        createMockItem({ id: "top-1", name: "Oxford Shirt", category: "TOP", subCategory: "Shirts", formality: "SMART_CASUAL", colorPrimary: "#F5F2EB" }),
        createMockItem({ id: "top-2", name: "Cashmere Knit", category: "TOP", subCategory: "Sweaters", formality: "SMART_CASUAL", colorPrimary: "#292624" }),
        createMockItem({ id: "bottom-1", name: "Tailored Trousers", category: "BOTTOM", subCategory: "Trousers", formality: "SMART_CASUAL", colorPrimary: "#4A4642" }),
        createMockItem({ id: "shoe-1", name: "Suede Chelsea Boots", category: "FOOTWEAR", subCategory: "Boots", formality: "SMART_CASUAL", colorPrimary: "#332219" }),
        createMockItem({ id: "shoe-2", name: "Minimal Leather Loafers", category: "FOOTWEAR", subCategory: "Loafers", formality: "SMART_CASUAL", colorPrimary: "#181716" }),
      ],
      total: 5,
    }),
  } as any;

  const engine = new OutfitGenerationService(ruleEvaluationEngine, stylingInstructionService, mockRepo);
  const result = await engine.generateOutfits("user-1", {
    occasion: "OFFICE",
    preferredStyle: "SMART_CASUAL",
    season: "ALL_SEASON",
    numberOfOutfits: 3,
    excludeRecentlyGeneratedOutfits: true,
  });

  assert.ok(result.outfits.length >= 1, "Should generate at least 1 valid outfit");
  assert.ok(result.outfits[0].score.compositeScore >= 0.70, "Composite score should meet threshold");
  assert.ok(result.outfits[0].stylingAdvice.shirtTuck.length > 0, "Should contain styling instructions");
  assert.ok(result.outfits[0].colorPalette.length >= 2, "Should have color palette");
});

// -----------------------------------------------------------------------------
// 5. Phase 2: Pruning, Pagination, Variety, Season, Vocabulary & Determinism
// -----------------------------------------------------------------------------
test("Performance & Pruning: 40 tops / 40 bottoms / 40 footwear finishes under 2s and <= MAX_CANDIDATES_EVALUATED", async () => {
  const items: WardrobeItemDto[] = [];
  for (let i = 0; i < 40; i++) {
    items.push(createMockItem({ id: `top-${String(i).padStart(2, "0")}`, name: `Top ${i}`, category: "TOP", subCategory: "Shirts" }));
    items.push(createMockItem({ id: `bot-${String(i).padStart(2, "0")}`, name: `Bottom ${i}`, category: "BOTTOM", subCategory: "Chinos" }));
    items.push(createMockItem({ id: `shoe-${String(i).padStart(2, "0")}`, name: `Shoe ${i}`, category: "FOOTWEAR", subCategory: "Loafers" }));
  }

  const paginatedRepo = {
    findMany: async (_userId: string, filters: { limit?: number; offset?: number }) => {
      const offset = filters.offset || 0;
      const limit = filters.limit || 100;
      return { items: items.slice(offset, offset + limit), total: items.length };
    },
  } as any;

  const engine = new OutfitGenerationService(ruleEvaluationEngine, stylingInstructionService, paginatedRepo);
  const start = Date.now();
  const result = await engine.generateOutfits("user-perf", {
    occasion: "CASUAL_OUTING",
    preferredStyle: "SMART_CASUAL",
    season: "ALL_SEASON",
    numberOfOutfits: 6,
    excludeRecentlyGeneratedOutfits: true,
  });
  const elapsed = Date.now() - start;

  assert.ok(elapsed < 2000, `Expected < 2000ms, took ${elapsed}ms`);
  assert.ok((result.evaluatedCandidates ?? 0) <= MAX_CANDIDATES_EVALUATED, `Evaluated ${result.evaluatedCandidates} > ${MAX_CANDIDATES_EVALUATED}`);
  assert.ok(result.outfits.length > 0);
});

test("Pagination (Truncation Fix): Considers items beyond position 100", async () => {
  const items: WardrobeItemDto[] = [];
  // First 105 items are mismatched for OFFICE / CLASSIC_TAILORING / WINTER
  for (let i = 0; i < 35; i++) {
    items.push(createMockItem({ id: `aaa-top-${i}`, category: "TOP", style: "ATHLEISURE", formality: "CASUAL", occasions: ["ATHLETIC"], seasonality: ["SUMMER"], colorPrimary: "#FF0000" }));
    items.push(createMockItem({ id: `aaa-bot-${i}`, category: "BOTTOM", subCategory: "Shorts", style: "ATHLEISURE", formality: "CASUAL", occasions: ["ATHLETIC"], seasonality: ["SUMMER"], colorPrimary: "#00FF00" }));
    items.push(createMockItem({ id: `aaa-shoe-${i}`, category: "FOOTWEAR", subCategory: "Sandals", style: "ATHLEISURE", formality: "CASUAL", occasions: ["ATHLETIC"], seasonality: ["SUMMER"], colorPrimary: "#0000FF" }));
  }
  // Items 106-108 (beyond position 100) are ideal for OFFICE / FORMAL / WINTER
  items.push(createMockItem({ id: "zzz-hero-top", name: "Hero Wool Knit", category: "TOP", subCategory: "Sweaters", style: "CLASSIC_TAILORING", formality: "BUSINESS_CASUAL", occasions: ["WORK"], seasonality: ["WINTER"], colorPrimary: "#F5F2EB" }));
  items.push(createMockItem({ id: "zzz-hero-bot", name: "Hero Flannel Trousers", category: "BOTTOM", subCategory: "Trousers", style: "CLASSIC_TAILORING", formality: "BUSINESS_CASUAL", occasions: ["WORK"], seasonality: ["WINTER"], colorPrimary: "#292624" }));
  items.push(createMockItem({ id: "zzz-hero-shoe", name: "Hero Derby Shoes", category: "FOOTWEAR", subCategory: "Derbies", style: "CLASSIC_TAILORING", formality: "BUSINESS_CASUAL", occasions: ["WORK"], seasonality: ["WINTER"], colorPrimary: "#181716" }));

  const paginatedRepo = {
    findMany: async (_userId: string, filters: { limit?: number; offset?: number }) => {
      const offset = filters.offset || 0;
      const limit = filters.limit || 100;
      return { items: items.slice(offset, offset + limit), total: items.length };
    },
  } as any;

  const engine = new OutfitGenerationService(ruleEvaluationEngine, stylingInstructionService, paginatedRepo);
  const result = await engine.generateOutfits("user-100plus", {
    occasion: "OFFICE",
    preferredStyle: "FORMAL",
    season: "WINTER",
    numberOfOutfits: 3,
    excludeRecentlyGeneratedOutfits: true,
  });

  const usedIds = new Set(result.outfits.flatMap((o) => o.items.map((s) => s.item.id)));
  assert.ok(usedIds.has("zzz-hero-top"), "Item beyond index 100 should be selected");
  assert.ok(usedIds.has("zzz-hero-bot"), "Item beyond index 100 should be selected");
});

test("Variety: Different outfits can contain different accessories and outerwear", async () => {
  const items: WardrobeItemDto[] = [
    createMockItem({ id: "top-1", name: "Top 1", category: "TOP", subCategory: "Shirts", colorPrimary: "#F5F2EB" }),
    createMockItem({ id: "top-2", name: "Top 2", category: "TOP", subCategory: "Polos", colorPrimary: "#FFFFFF" }),
    createMockItem({ id: "bot-1", name: "Bottom 1", category: "BOTTOM", subCategory: "Chinos", colorPrimary: "#292624" }),
    createMockItem({ id: "bot-2", name: "Bottom 2", category: "BOTTOM", subCategory: "Trousers", colorPrimary: "#4A4642" }),
    createMockItem({ id: "shoe-1", name: "Shoe 1", category: "FOOTWEAR", subCategory: "Loafers", colorPrimary: "#181716" }),
    createMockItem({ id: "acc-1", name: "Watch 1", category: "ACCESSORY", subCategory: "Watches", colorPrimary: "#292624" }),
    createMockItem({ id: "acc-2", name: "Belt 2", category: "ACCESSORY", subCategory: "Belts", colorPrimary: "#332219" }),
    createMockItem({ id: "acc-3", name: "Sunglasses 3", category: "EYEWEAR", subCategory: "Sunglasses", colorPrimary: "#181716" }),
    createMockItem({ id: "out-1", name: "Blazer 1", category: "OUTERWEAR", subCategory: "Blazers", colorPrimary: "#1E2A38" }),
    createMockItem({ id: "out-2", name: "Jacket 2", category: "OUTERWEAR", subCategory: "Jackets", colorPrimary: "#4A4642" }),
  ];

  const repo = { findMany: async () => ({ items, total: items.length }) } as any;
  const engine = new OutfitGenerationService(ruleEvaluationEngine, stylingInstructionService, repo);
  const result = await engine.generateOutfits("user-var", {
    occasion: "CASUAL_OUTING",
    preferredStyle: "SMART_CASUAL",
    season: "FALL",
    numberOfOutfits: 8,
    excludeRecentlyGeneratedOutfits: true,
  });

  const accIdsUsed = new Set(
    result.outfits
      .flatMap((o) => o.items)
      .filter((s) => ["ACCESSORY", "EYEWEAR"].includes(s.item.category))
      .map((s) => s.item.id)
  );
  assert.ok(accIdsUsed.size >= 2, `Expected >= 2 distinct accessories across outfits, got ${accIdsUsed.size}`);
});

test("Season Logic: SUMMER excludes outerwear, SPRING is mild (light allowed, heavy wool penalized), WINTER includes outerwear", async () => {
  const lightJacket = createMockItem({ id: "out-light", name: "Cotton Chore Jacket", category: "OUTERWEAR", subCategory: "Jackets", material: "COTTON", seasonality: ["SPRING", "FALL"], colorPrimary: "#292624" });
  const heavyWoolCoat = createMockItem({ id: "out-wool", name: "Heavy Wool Overcoat", category: "OUTERWEAR", subCategory: "Overcoats", material: "WOOL", seasonality: ["WINTER", "FALL"], colorPrimary: "#181716" });
  const top = createMockItem({ id: "top-s", category: "TOP", subCategory: "Shirts", seasonality: ["ALL_SEASON"], colorPrimary: "#F5F2EB" });
  const bot = createMockItem({ id: "bot-s", category: "BOTTOM", subCategory: "Chinos", seasonality: ["ALL_SEASON"], colorPrimary: "#4A4642" });
  const shoe = createMockItem({ id: "shoe-s", category: "FOOTWEAR", subCategory: "Loafers", seasonality: ["ALL_SEASON"], colorPrimary: "#181716" });

  // Rule evaluation: SPRING penalizes heavy wool overcoat compared to light cotton jacket
  const springLight = ruleEvaluationEngine.evaluateSeasonSuitability([top, bot, shoe, lightJacket], "SPRING");
  const springHeavy = ruleEvaluationEngine.evaluateSeasonSuitability([top, bot, shoe, heavyWoolCoat], "SPRING");
  assert.ok(springLight.score > springHeavy.score, `Expected SPRING light outerwear (${springLight.score}) > heavy wool (${springHeavy.score})`);

  const items = [top, bot, shoe, lightJacket, heavyWoolCoat];
  const repo = { findMany: async () => ({ items, total: items.length }) } as any;
  const engine = new OutfitGenerationService(ruleEvaluationEngine, stylingInstructionService, repo);

  const summerRes = await engine.generateOutfits("u1", { occasion: "CASUAL_OUTING", preferredStyle: "SMART_CASUAL", season: "SUMMER", numberOfOutfits: 4, excludeRecentlyGeneratedOutfits: true });
  const summerHasOuterwear = summerRes.outfits.some((o) => o.items.some((s) => s.slot === "OUTER_TOP"));
  assert.equal(summerHasOuterwear, false, "SUMMER must exclude outerwear");

  const winterRes = await engine.generateOutfits("u1", { occasion: "CASUAL_OUTING", preferredStyle: "SMART_CASUAL", season: "WINTER", numberOfOutfits: 4, excludeRecentlyGeneratedOutfits: true });
  const winterHasOuterwear = winterRes.outfits.some((o) => o.items.some((s) => s.slot === "OUTER_TOP"));
  assert.equal(winterHasOuterwear, true, "WINTER should include outerwear");
});

test("Vocabulary Mapping: Exhaustive coverage of Prisma OccasionType & AestheticType and validation errors", () => {
  const prismaOccasionTypes = ["WORK", "DATE_NIGHT", "CASUAL_OUTING", "FORMAL_EVENT", "TRAVEL", "LOUNGE", "ATHLETIC", "GALA", "PARTY"];
  for (const occ of prismaOccasionTypes) {
    assert.ok(occ in OCCASION_VOCABULARY, `Prisma OccasionType ${occ} missing from OCCASION_VOCABULARY`);
    assert.ok(normalizeOccasion(occ));
  }

  const prismaAestheticTypes = ["MINIMALIST", "QUIET_LUXURY", "STREETWEAR", "CLASSIC_TAILORING", "SMART_CASUAL", "AVANT_GARDE", "ATHLEISURE", "OLD_MONEY", "MONOCHROME", "BOHEMIAN"];
  for (const aes of prismaAestheticTypes) {
    assert.ok(aes in STYLE_VOCABULARY, `Prisma AestheticType ${aes} missing from STYLE_VOCABULARY`);
    assert.ok(normalizeStyle(aes));
  }

  assert.throws(() => normalizeOccasion("UNKNOWN_OCCASION"), BadRequestError);
  assert.throws(() => normalizeStyle("UNKNOWN_STYLE"), BadRequestError);
  assert.throws(() => GenerateOutfitsInputSchema.parse({ occasion: "UNKNOWN_OCCASION" }));
  assert.throws(() => GenerateOutfitsInputSchema.parse({ preferredStyle: "UNKNOWN_STYLE" }));
});

test("Determinism: Running generation twice with identical input yields identical ordering", async () => {
  const items: WardrobeItemDto[] = [
    createMockItem({ id: "t-b", name: "Top B", category: "TOP", subCategory: "Shirts", colorPrimary: "#F5F2EB" }),
    createMockItem({ id: "t-a", name: "Top A", category: "TOP", subCategory: "Shirts", colorPrimary: "#F5F2EB" }),
    createMockItem({ id: "b-b", name: "Bot B", category: "BOTTOM", subCategory: "Chinos", colorPrimary: "#292624" }),
    createMockItem({ id: "b-a", name: "Bot A", category: "BOTTOM", subCategory: "Chinos", colorPrimary: "#292624" }),
    createMockItem({ id: "s-a", name: "Shoe A", category: "FOOTWEAR", subCategory: "Loafers", colorPrimary: "#181716" }),
  ];

  const repo = { findMany: async () => ({ items, total: items.length }) } as any;
  const engine = new OutfitGenerationService(ruleEvaluationEngine, stylingInstructionService, repo);

  const req = {
    occasion: "CASUAL_OUTING" as const,
    preferredStyle: "SMART_CASUAL" as const,
    season: "ALL_SEASON" as const,
    numberOfOutfits: 5,
    excludeRecentlyGeneratedOutfits: true,
  };

  const run1 = await engine.generateOutfits("u-det", req);
  const run2 = await engine.generateOutfits("u-det", req);

  const sig1 = run1.outfits.map((o) => o.items.map((s) => s.item.id).join(","));
  const sig2 = run2.outfits.map((o) => o.items.map((s) => s.item.id).join(","));
  assert.deepEqual(sig1, sig2);
});
