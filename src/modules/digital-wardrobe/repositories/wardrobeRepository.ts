import { prisma } from "../../../lib/prisma.ts";
import { NotFoundError } from "../../../lib/apiErrorCore.ts";
import type { CreateWardrobeItemInput, UpdateWardrobeItemInput, WardrobeQueryFilter } from "../validations";
import {
  GarmentCategory,
  FormalityLevel,
  Season,
  ItemStatus,
  AestheticType,
  Prisma,
} from "@prisma/client";

export class WardrobeRepository {
  async findById(id: string, userId: string) {
    return prisma.wardrobeItem.findFirst({
      where: { id, userId },
      include: {
        garmentMapping: {
          include: {
            garmentAsset: true,
          },
        },
      },
    });
  }

  async findMany(userId: string, filter: WardrobeQueryFilter) {
    const where: Prisma.WardrobeItemWhereInput = {
      userId,
    };

    if (filter.status && filter.status !== "ALL") {
      where.status = filter.status as ItemStatus;
    } else {
      // By default show all non-archived items unless explicitly asked
      where.status = { not: ItemStatus.ARCHIVED };
    }

    if (filter.category && filter.category !== "ALL") {
      where.category = filter.category as GarmentCategory;
    }

    if (filter.subCategory && filter.subCategory !== "ALL") {
      where.subCategory = filter.subCategory;
    }

    if (filter.formality && filter.formality !== "ALL") {
      where.formality = filter.formality as FormalityLevel;
    }

    if (filter.style && filter.style !== "ALL") {
      where.style = filter.style as AestheticType;
    }

    if (filter.color && filter.color !== "ALL") {
      where.colorPrimary = {
        contains: filter.color,
        mode: "insensitive",
      };
    }

    if (filter.season && filter.season !== "ALL") {
      where.seasonality = {
        has: filter.season as Season,
      };
    }

    if (filter.isFavorite !== undefined) {
      where.isFavorite = filter.isFavorite;
    }

    if (filter.search && filter.search.trim()) {
      const q = filter.search.trim();
      where.OR = [
        { name: { contains: q, mode: "insensitive" } },
        { brand: { contains: q, mode: "insensitive" } },
        { subCategory: { contains: q, mode: "insensitive" } },
        { notes: { contains: q, mode: "insensitive" } },
      ];
    }

    let orderBy: Prisma.WardrobeItemOrderByWithRelationInput = { createdAt: "desc" };
    if (filter.sortBy === "most_worn") {
      orderBy = { wearCount: "desc" };
    } else if (filter.sortBy === "name") {
      orderBy = { name: "asc" };
    } else if (filter.sortBy === "brand") {
      orderBy = { brand: "asc" };
    }

    const [items, total] = await Promise.all([
      prisma.wardrobeItem.findMany({
        where,
        take: filter.limit,
        skip: filter.offset,
        orderBy: [orderBy, { id: "asc" }],
        include: {
          garmentMapping: true,
        },
      }),
      prisma.wardrobeItem.count({ where }),
    ]);

    return { items, total };
  }

  async create(userId: string, input: CreateWardrobeItemInput) {
    return prisma.wardrobeItem.create({
      data: {
        userId,
        ...input,
        purchasePrice: input.purchasePrice ? input.purchasePrice : null,
      },
    });
  }

  async update(id: string, userId: string, input: UpdateWardrobeItemInput) {
    try {
      return await prisma.wardrobeItem.update({ where: { id, userId }, data: input });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
        throw new NotFoundError("Wardrobe item not found");
      }
      throw error;
    }
  }

  async delete(id: string, userId: string) {
    const removed = await prisma.wardrobeItem.deleteMany({ where: { id, userId } });
    if (!removed.count) throw new NotFoundError("Wardrobe item not found");
  }

  async recordWear(id: string, userId: string) {
    return prisma.wardrobeItem.updateMany({
      where: { id, userId },
      data: {
        wearCount: { increment: 1 },
        lastWornAt: new Date(),
      },
    });
  }

  async updateStatus(id: string, userId: string, status: ItemStatus) {
    return prisma.wardrobeItem.updateMany({
      where: { id, userId },
      data: {
        status,
      },
    });
  }
}

export const wardrobeRepository = new WardrobeRepository();
