import { wardrobeRepository, type WardrobeRepository } from "../repositories/wardrobeRepository.ts";
import type { CreateWardrobeItemInput, UpdateWardrobeItemInput, WardrobeQueryFilter } from "../validations";
import type { ItemStatus } from "@prisma/client";
import { BadRequestError, NotFoundError } from "../../../lib/apiErrorCore.ts";
import { isOwnedWardrobePath } from "../../../lib/wardrobeImage.ts";

export class WardrobeService {
  private readonly repo: WardrobeRepository;

  constructor(repo: WardrobeRepository = wardrobeRepository) {
    this.repo = repo;
  }

  async getItem(id: string, userId: string) {
    const item = await this.repo.findById(id, userId);
    if (!item) throw new NotFoundError("Wardrobe item not found");
    return item;
  }

  async listItems(userId: string, filter: WardrobeQueryFilter) {
    return this.repo.findMany(userId, filter);
  }

  async addItem(userId: string, input: CreateWardrobeItemInput) {
    return this.repo.create(userId, this.imageFields(userId, input));
  }

  async editItem(id: string, userId: string, input: UpdateWardrobeItemInput) {
    return this.repo.update(id, userId, this.imageFields(userId, input));
  }

  async removeItem(id: string, userId: string) {
    return this.repo.delete(id, userId);
  }

  async logWear(id: string, userId: string) {
    return this.repo.recordWear(id, userId);
  }

  async setStatus(id: string, userId: string, status: ItemStatus) {
    return this.repo.updateStatus(id, userId, status);
  }

  private imageFields<T extends UpdateWardrobeItemInput>(userId: string, input: T) {
    const { storagePath } = input;
    if (storagePath && !isOwnedWardrobePath(storagePath, userId)) {
      throw new BadRequestError("Invalid wardrobe image reference");
    }
    return { ...input, storagePath, imageUrl: storagePath === undefined ? undefined : null };
  }
}

export const wardrobeService = new WardrobeService();
