import { PrismaClient } from "@prisma/client";
import { normalizeHexColor } from "../src/lib/colorUtils.ts";

export interface ColorBackfillCandidate {
  id: string;
  name: string;
  colorPrimary: string;
  colorSecondary: string | null;
}

export interface ColorBackfillUpdate {
  id: string;
  name: string;
  colorPrimary?: { from: string; to: string };
  colorSecondary?: { from: string | null; to: string | null };
  warnings: string[];
}

export function computeColorNormalizationUpdates(
  items: ColorBackfillCandidate[]
): ColorBackfillUpdate[] {
  const updates: ColorBackfillUpdate[] = [];

  for (const item of items) {
    const warnings: string[] = [];
    let primaryChange: { from: string; to: string } | undefined;
    let secondaryChange: { from: string | null; to: string | null } | undefined;

    const normalizedPrimary = normalizeHexColor(item.colorPrimary);
    if (!normalizedPrimary) {
      warnings.push(`Unrecognized colorPrimary "${item.colorPrimary}"`);
    } else if (normalizedPrimary !== item.colorPrimary) {
      primaryChange = { from: item.colorPrimary, to: normalizedPrimary };
    }

    if (item.colorSecondary && item.colorSecondary.trim() !== "") {
      const normalizedSecondary = normalizeHexColor(item.colorSecondary);
      if (!normalizedSecondary) {
        warnings.push(`Unrecognized colorSecondary "${item.colorSecondary}"`);
      } else if (normalizedSecondary !== item.colorSecondary) {
        secondaryChange = { from: item.colorSecondary, to: normalizedSecondary };
      }
    }

    if (primaryChange || secondaryChange || warnings.length > 0) {
      updates.push({
        id: item.id,
        name: item.name,
        colorPrimary: primaryChange,
        colorSecondary: secondaryChange,
        warnings,
      });
    }
  }

  return updates;
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const prisma = new PrismaClient();

  try {
    const items = await prisma.wardrobeItem.findMany({
      select: {
        id: true,
        name: true,
        colorPrimary: true,
        colorSecondary: true,
      },
    });

    const planned = computeColorNormalizationUpdates(items);
    console.log(
      `Scanned ${items.length} wardrobe items. Planned updates: ${planned.length} (dryRun=${dryRun}).`
    );

    for (const u of planned) {
      console.log(JSON.stringify(u));
      if (!dryRun && (u.colorPrimary || u.colorSecondary)) {
        await prisma.wardrobeItem.update({
          where: { id: u.id },
          data: {
            ...(u.colorPrimary ? { colorPrimary: u.colorPrimary.to } : {}),
            ...(u.colorSecondary ? { colorSecondary: u.colorSecondary.to } : {}),
          },
        });
      }
    }
  } finally {
    await prisma.$disconnect();
  }
}

const isDirectExecution =
  typeof process !== "undefined" &&
  process.argv[1] &&
  process.argv[1].endsWith("normalize-colors.ts");

if (isDirectExecution) {
  main().catch((err) => {
    console.error("Color backfill failed:", err);
    process.exit(1);
  });
}
