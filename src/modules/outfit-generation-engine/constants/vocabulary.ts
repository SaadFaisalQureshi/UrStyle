import { BadRequestError } from "../../../lib/apiErrorCore.ts";
import type { OccasionInput, StyleInput } from "./scoringWeights.ts";

export type PrismaOccasionType =
  | "WORK"
  | "DATE_NIGHT"
  | "CASUAL_OUTING"
  | "FORMAL_EVENT"
  | "TRAVEL"
  | "LOUNGE"
  | "ATHLETIC"
  | "GALA"
  | "PARTY";

export type PrismaAestheticType =
  | "MINIMALIST"
  | "QUIET_LUXURY"
  | "STREETWEAR"
  | "CLASSIC_TAILORING"
  | "SMART_CASUAL"
  | "AVANT_GARDE"
  | "ATHLEISURE"
  | "OLD_MONEY"
  | "MONOCHROME"
  | "BOHEMIAN";

export interface OccasionMappingEntry {
  engineKey: OccasionInput;
  prismaEnum: PrismaOccasionType;
  note?: string;
}

export interface StyleMappingEntry {
  engineKey: StyleInput;
  prismaEnum: PrismaAestheticType;
  note?: string;
}

/**
 * Single source of truth mapping UI / API / Prisma occasion inputs
 * to deterministic engine keys and Prisma OccasionType enum values.
 */
export const OCCASION_VOCABULARY = {
  CASUAL_OUTING: { engineKey: "CASUAL_OUTING", prismaEnum: "CASUAL_OUTING" },
  UNIVERSITY: {
    engineKey: "UNIVERSITY",
    prismaEnum: "CASUAL_OUTING",
    note: "Prisma OccasionType has no UNIVERSITY enum; persisted as CASUAL_OUTING",
  },
  OFFICE: { engineKey: "OFFICE", prismaEnum: "WORK" },
  WORK: { engineKey: "OFFICE", prismaEnum: "WORK" },
  DATE: { engineKey: "DATE", prismaEnum: "DATE_NIGHT" },
  DATE_NIGHT: { engineKey: "DATE", prismaEnum: "DATE_NIGHT" },
  PARTY: { engineKey: "PARTY", prismaEnum: "PARTY" },
  WEDDING: {
    engineKey: "WEDDING",
    prismaEnum: "FORMAL_EVENT",
    note: "Prisma OccasionType has no WEDDING enum; persisted as FORMAL_EVENT",
  },
  FORMAL_EVENT: { engineKey: "FORMAL_EVENT", prismaEnum: "FORMAL_EVENT" },
  GALA: { engineKey: "FORMAL_EVENT", prismaEnum: "GALA" },
  GYM: { engineKey: "GYM", prismaEnum: "ATHLETIC" },
  ATHLETIC: { engineKey: "GYM", prismaEnum: "ATHLETIC" },
  TRAVEL: { engineKey: "TRAVEL", prismaEnum: "TRAVEL" },
  LOUNGE: { engineKey: "CASUAL_OUTING", prismaEnum: "LOUNGE" },
} as const satisfies Record<string, OccasionMappingEntry>;

export type OccasionVocabularyKey = keyof typeof OCCASION_VOCABULARY;

/**
 * Single source of truth mapping UI / API / Prisma style inputs
 * to deterministic engine keys and Prisma AestheticType enum values.
 */
export const STYLE_VOCABULARY = {
  CASUAL: {
    engineKey: "CASUAL",
    prismaEnum: "SMART_CASUAL",
    note: "Prisma AestheticType has no CASUAL enum; persisted as SMART_CASUAL",
  },
  SMART_CASUAL: { engineKey: "SMART_CASUAL", prismaEnum: "SMART_CASUAL" },
  BUSINESS_CASUAL: {
    engineKey: "BUSINESS_CASUAL",
    prismaEnum: "SMART_CASUAL",
    note: "Prisma AestheticType has no BUSINESS_CASUAL enum; persisted as SMART_CASUAL",
  },
  FORMAL: { engineKey: "FORMAL", prismaEnum: "CLASSIC_TAILORING" },
  BUSINESS_FORMAL: { engineKey: "FORMAL", prismaEnum: "CLASSIC_TAILORING" },
  CLASSIC_TAILORING: { engineKey: "FORMAL", prismaEnum: "CLASSIC_TAILORING" },
  STREETWEAR: { engineKey: "STREETWEAR", prismaEnum: "STREETWEAR" },
  MINIMAL: { engineKey: "MINIMAL", prismaEnum: "MINIMALIST" },
  MINIMALIST: { engineKey: "MINIMAL", prismaEnum: "MINIMALIST" },
  OLD_MONEY: { engineKey: "OLD_MONEY", prismaEnum: "OLD_MONEY" },
  QUIET_LUXURY: { engineKey: "OLD_MONEY", prismaEnum: "QUIET_LUXURY" },
  SPORTY: { engineKey: "SPORTY", prismaEnum: "ATHLEISURE" },
  ATHLEISURE: { engineKey: "SPORTY", prismaEnum: "ATHLEISURE" },
  AVANT_GARDE: { engineKey: "STREETWEAR", prismaEnum: "AVANT_GARDE" },
  MONOCHROME: { engineKey: "MINIMAL", prismaEnum: "MONOCHROME" },
  BOHEMIAN: { engineKey: "CASUAL", prismaEnum: "BOHEMIAN" },
} as const satisfies Record<string, StyleMappingEntry>;

export type StyleVocabularyKey = keyof typeof STYLE_VOCABULARY;

export const VALID_OCCASION_INPUTS = Object.keys(OCCASION_VOCABULARY) as [
  OccasionVocabularyKey,
  ...OccasionVocabularyKey[],
];

export const VALID_STYLE_INPUTS = Object.keys(STYLE_VOCABULARY) as [
  StyleVocabularyKey,
  ...StyleVocabularyKey[],
];

export function normalizeOccasion(occasion: string): OccasionInput {
  const key = occasion.trim().toUpperCase() as OccasionVocabularyKey;
  const entry = OCCASION_VOCABULARY[key];
  if (!entry) {
    throw new BadRequestError("Unsupported occasion");
  }
  return entry.engineKey;
}

export function normalizeStyle(style: string): StyleInput {
  const key = style.trim().toUpperCase() as StyleVocabularyKey;
  const entry = STYLE_VOCABULARY[key];
  if (!entry) {
    throw new BadRequestError("Unsupported style");
  }
  return entry.engineKey;
}

export function toPrismaOccasion(occasion: string): PrismaOccasionType {
  const key = occasion.trim().toUpperCase() as OccasionVocabularyKey;
  const entry = OCCASION_VOCABULARY[key];
  if (!entry) {
    throw new BadRequestError("Unsupported occasion");
  }
  return entry.prismaEnum;
}

export function toPrismaAesthetic(style: string): PrismaAestheticType {
  const key = style.trim().toUpperCase() as StyleVocabularyKey;
  const entry = STYLE_VOCABULARY[key];
  if (!entry) {
    throw new BadRequestError("Unsupported style");
  }
  return entry.prismaEnum;
}
