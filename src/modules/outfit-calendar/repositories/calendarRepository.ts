import { prisma } from "../../../lib/prisma.ts";
import type { ScheduleOutfitInput, UpdateCalendarEntryInput } from "../validations";
import { Prisma } from "@prisma/client";
import { ConflictError, NotFoundError } from "../../../lib/apiErrorCore.ts";

export class CalendarRepository {
  async markWorn(userId: string, outfitId: string, date: string) {
    const start = new Date(`${date}T00:00:00.000Z`);
    const nextDay = new Date(start.getTime() + 86_400_000);
    const noon = new Date(`${date}T12:00:00.000Z`);

    for (let attempt = 0; ; attempt++) {
      try {
        return await prisma.$transaction(async (tx) => {
          const outfit = await tx.outfit.findFirst({
            where: { id: outfitId, userId },
            select: { id: true, occasion: true },
          });
          if (!outfit) throw new NotFoundError("Outfit not found");

          const entries = await tx.calendarEntry.findMany({
            where: { userId, outfitId, scheduledDate: { gte: start, lt: nextDay } },
            orderBy: [{ isWorn: "desc" }, { scheduledDate: "asc" }, { id: "asc" }],
            take: 2,
          });
          const [entry] = entries;
          if (entry?.isWorn) return entry;
          if (entries.length > 1) {
            throw new ConflictError("This outfit has multiple plans today. Mark the correct entry in Calendar.");
          }
          if (entry) {
            return tx.calendarEntry.update({
              where: { id: entry.id, userId },
              data: { isWorn: true },
            });
          }
          return tx.calendarEntry.create({
            data: { userId, outfitId, scheduledDate: noon, occasion: outfit.occasion, isWorn: true },
          });
        }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
      } catch (error) {
        if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2034") throw error;
        if (attempt >= 3) throw new ConflictError("Calendar changed. Please try again.");
      }
    }
  }

  async listByMonth(userId: string, startDate: Date, endDate: Date) {
    return prisma.calendarEntry.findMany({
      where: {
        userId,
        scheduledDate: {
          gte: startDate,
          lte: endDate,
        },
      },
      include: {
        outfit: {
          include: {
            items: {
              include: {
                wardrobeItem: true,
              },
            },
          },
        },
      },
      orderBy: { scheduledDate: "asc" },
    });
  }

  async schedule(userId: string, input: ScheduleOutfitInput) {
    return prisma.calendarEntry.create({
      data: {
        userId,
        outfitId: input.outfitId,
        scheduledDate: new Date(input.scheduledDate),
        timeOfDay: input.timeOfDay,
        occasion: input.occasion,
        notes: input.notes,
        isWorn: input.isWorn,
      },
      include: {
        outfit: true,
      },
    });
  }

  async update(id: string, userId: string, input: UpdateCalendarEntryInput) {
    return prisma.calendarEntry.updateMany({
      where: { id, userId },
      data: {
        ...(input.scheduledDate ? { scheduledDate: new Date(input.scheduledDate) } : {}),
        timeOfDay: input.timeOfDay,
        occasion: input.occasion,
        isWorn: input.isWorn,
        notes: input.notes,
      },
    });
  }

  async delete(id: string, userId: string) {
    return prisma.calendarEntry.deleteMany({
      where: { id, userId },
    });
  }
}

export const calendarRepository = new CalendarRepository();
