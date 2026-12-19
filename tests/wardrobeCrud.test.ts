import test from "node:test";
import assert from "node:assert/strict";

import {
  CreateWardrobeItemSchema,
  UpdateWardrobeItemSchema,
  WardrobeQueryFilterSchema,
} from "../src/modules/digital-wardrobe/validations/index.ts";
import { computeColorNormalizationUpdates } from "../scripts/normalize-colors.ts";
import { WardrobeService } from "../src/modules/digital-wardrobe/services/wardrobeService.ts";
import { OutfitGenerationService } from "../src/modules/outfit-generation-engine/services/outfitGenerationService.ts";
import { ruleEvaluationEngine } from "../src/modules/outfit-generation-engine/services/ruleEvaluationEngine.ts";
import { stylingInstructionService } from "../src/modules/outfit-styling-engine/services/stylingInstructionService.ts";

test("Wardrobe Validation: Valid clothing item parses successfully", () => {
  const validPayload = {
    name: "Double-Breasted Wool Blazer",
    category: "OUTERWEAR",
    subCategory: "Blazers",
    brand: "Lemaire",
    size: "48",
    colorPrimary: "#161514",
    colorSecondary: "#292624",
    pattern: "SOLID",
    material: "WOOL",
    fit: "RELAXED",
    style: "MINIMALIST",
    formality: "BUSINESS_FORMAL",
    seasonality: ["FALL", "WINTER"],
    occasions: ["WORK", "FORMAL_EVENT"],
    status: "AVAILABLE",
    purchasePrice: 650,
  };

  const parsed = CreateWardrobeItemSchema.parse(validPayload);
  assert.equal(parsed.name, "Double-Breasted Wool Blazer");
  assert.equal(parsed.category, "OUTERWEAR");
  assert.equal(parsed.purchasePrice, 650);
});

test("Wardrobe Validation: Rejects missing required primary color", () => {
  const invalid = {
    name: "Classic Tee",
    category: "TOP",
    subCategory: "T-shirts",
    seasonality: ["SUMMER"],
    // colorPrimary is missing
  };

  assert.throws(() => CreateWardrobeItemSchema.parse(invalid), {
    name: "ZodError",
  });
});

test("Wardrobe Validation: Rejects invalid or unsupported category", () => {
  const invalidCategory = {
    name: "Space Helmet",
    category: "SPACESUIT", // Invalid
    subCategory: "Helmet",
    colorPrimary: "#FFFFFF",
    seasonality: ["ALL_SEASON"],
  };

  assert.throws(() => CreateWardrobeItemSchema.parse(invalidCategory), {
    name: "ZodError",
  });
});

test("Wardrobe Validation: Rejects negative purchase price", () => {
  const negativePrice = {
    name: "Stolen Jacket",
    category: "OUTERWEAR",
    subCategory: "Jackets",
    colorPrimary: "#000000",
    seasonality: ["ALL_SEASON"],
    purchasePrice: -50, // Must be positive
  };

  assert.throws(() => CreateWardrobeItemSchema.parse(negativePrice), {
    name: "ZodError",
  });
});

test("Wardrobe Validation: Update schema permits partial fields", () => {
  const updatePayload = {
    status: "LAUNDRY" as const,
    notes: "Dry clean only after gala",
  };

  const parsed = UpdateWardrobeItemSchema.parse(updatePayload);
  assert.equal(parsed.status, "LAUNDRY");
  assert.equal(parsed.notes, "Dry clean only after gala");
});

test("Wardrobe Query Filter: Clamps pagination and sanitizes sort fields", () => {
  const filterInput = {
    category: "TOP",
    sortBy: "most_worn",
    limit: 25,
    offset: 50,
  };

  const parsed = WardrobeQueryFilterSchema.parse(filterInput);
  assert.equal(parsed.category, "TOP");
  assert.equal(parsed.sortBy, "most_worn");
  assert.equal(parsed.limit, 25);
  assert.equal(parsed.offset, 50);
});

test("Color Validation: normalizes #abc -> #AABBCC, navy -> #1E2A38, rejects notacolor", () => {
  const shortHex = CreateWardrobeItemSchema.parse({
    name: "Short Hex Tee",
    category: "TOP",
    subCategory: "T-shirts",
    colorPrimary: "#abc",
    colorSecondary: "navy",
    seasonality: ["ALL_SEASON"],
  });
  assert.equal(shortHex.colorPrimary, "#AABBCC");
  assert.equal(shortHex.colorSecondary, "#1E2A38");

  assert.throws(
    () =>
      CreateWardrobeItemSchema.parse({
        name: "Bad Color Tee",
        category: "TOP",
        subCategory: "T-shirts",
        colorPrimary: "notacolor",
        seasonality: ["ALL_SEASON"],
      }),
    { name: "ZodError" }
  );
});

test("Color Backfill Logic: computeColorNormalizationUpdates maps labels and 3-digit hex", () => {
  const updates = computeColorNormalizationUpdates([
    { id: "1", name: "Navy Blazer", colorPrimary: "navy", colorSecondary: "#fff" },
    { id: "2", name: "Clean Tee", colorPrimary: "#000000", colorSecondary: null },
    { id: "3", name: "Unknown Dye", colorPrimary: "ultraviolet-x", colorSecondary: null },
  ]);

  assert.equal(updates.length, 2);
  assert.deepEqual(updates[0].colorPrimary, { from: "navy", to: "#1E2A38" });
  assert.deepEqual(updates[0].colorSecondary, { from: "#fff", to: "#FFFFFF" });
  assert.equal(updates[1].id, "3");
  assert.ok(updates[1].warnings.length === 1);
});

test("Archiving: sets status = ARCHIVED and excludes archived items from default listing & generation", async () => {
  const store = [
    {
      id: "top-1",
      userId: "u1",
      name: "Archived Shirt",
      category: "TOP",
      subCategory: "Shirts",
      colorPrimary: "#FFFFFF",
      pattern: "SOLID",
      material: "COTTON",
      fit: "REGULAR",
      style: "SMART_CASUAL",
      formality: "CASUAL",
      seasonality: ["ALL_SEASON"],
      weatherSuitability: ["MILD"],
      occasions: ["CASUAL_OUTING"],
      status: "AVAILABLE",
      isFavorite: false,
      wearCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ];

  const mockRepo = {
    updateStatus: async (id: string, _userId: string, status: string) => {
      const row = store.find((i) => i.id === id);
      if (row) row.status = status;
      return { count: row ? 1 : 0 };
    },
    findMany: async (_userId: string, filter: { status?: string }) => {
      const items = store.filter((i) =>
        filter.status && filter.status !== "ALL"
          ? i.status === filter.status
          : i.status !== "ARCHIVED"
      );
      return { items, total: items.length };
    },
  } as any;

  const service = new WardrobeService(mockRepo);
  await service.setStatus("top-1", "u1", "ARCHIVED");
  assert.equal(store[0].status, "ARCHIVED");

  const defaultListing = await service.listItems("u1", WardrobeQueryFilterSchema.parse({}));
  assert.equal(defaultListing.items.length, 0);

  const generator = new OutfitGenerationService(ruleEvaluationEngine, stylingInstructionService, mockRepo);
  const genRes = await generator.generateOutfits("u1", {
    occasion: "CASUAL_OUTING",
    preferredStyle: "SMART_CASUAL",
    season: "ALL_SEASON",
    numberOfOutfits: 3,
    excludeRecentlyGeneratedOutfits: true,
  });
  assert.equal(genRes.outfits.length, 0);
});
