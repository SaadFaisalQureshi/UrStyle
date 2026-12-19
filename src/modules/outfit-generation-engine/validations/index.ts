import { z } from "zod";
import {
  VALID_OCCASION_INPUTS,
  VALID_STYLE_INPUTS,
} from "../constants/vocabulary.ts";

export const GenerateOutfitsInputSchema = z.object({
  occasion: z.enum(VALID_OCCASION_INPUTS).default("CASUAL_OUTING"),
  preferredStyle: z.enum(VALID_STYLE_INPUTS).default("SMART_CASUAL"),
  season: z
    .enum(["SPRING", "SUMMER", "FALL", "WINTER", "ALL_SEASON"])
    .default("ALL_SEASON"),
  optionalColorPreference: z.string().optional(),
  numberOfOutfits: z.number().int().min(1).max(10).default(4),
  excludeRecentlyGeneratedOutfits: z.boolean().default(true),
  recentOutfitIds: z.array(z.string().max(300)).max(10).optional(),
  requiredItemIds: z.array(z.string()).max(10).optional(),
  excludedItemIds: z.array(z.string()).max(100).optional(),
});

export type GenerateOutfitsInput = z.infer<typeof GenerateOutfitsInputSchema>;
