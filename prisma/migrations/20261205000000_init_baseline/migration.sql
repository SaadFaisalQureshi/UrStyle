-- CreateEnum
CREATE TYPE "GenderPreference" AS ENUM ('MALE', 'FEMALE', 'UNISEX', 'NON_BINARY');

-- CreateEnum
CREATE TYPE "AestheticType" AS ENUM ('MINIMALIST', 'QUIET_LUXURY', 'STREETWEAR', 'CLASSIC_TAILORING', 'SMART_CASUAL', 'AVANT_GARDE', 'ATHLEISURE', 'OLD_MONEY', 'MONOCHROME', 'BOHEMIAN');

-- CreateEnum
CREATE TYPE "BodyShape" AS ENUM ('RECTANGLE', 'INVERTED_TRIANGLE', 'HOURGLASS', 'PEAR', 'ATHLETIC', 'OVAL');

-- CreateEnum
CREATE TYPE "PreferredFit" AS ENUM ('SLIM', 'REGULAR', 'RELAXED', 'OVERSIZED');

-- CreateEnum
CREATE TYPE "GarmentCategory" AS ENUM ('TOP', 'BOTTOM', 'FOOTWEAR', 'OUTERWEAR', 'ACCESSORY', 'HEADWEAR', 'EYEWEAR', 'TIMEPIECE', 'BAG', 'JEWELRY');

-- CreateEnum
CREATE TYPE "GarmentSlot" AS ENUM ('HEAD', 'FACE', 'NECK', 'INNER_TOP', 'OUTER_TOP', 'BOTTOM', 'FOOTWEAR', 'WRIST', 'ACCESSORY_PRIMARY', 'ACCESSORY_SECONDARY');

-- CreateEnum
CREATE TYPE "GarmentPattern" AS ENUM ('SOLID', 'STRIPED', 'CHECKERED', 'FLORAL', 'GRAPHIC', 'TEXTURED', 'HERRINGBONE', 'HOUNDSTOOTH', 'PAISLEY');

-- CreateEnum
CREATE TYPE "GarmentMaterial" AS ENUM ('COTTON', 'LINEN', 'WOOL', 'CASHMERE', 'SILK', 'DENIM', 'LEATHER', 'SUEDE', 'SYNTHETIC', 'FLEECE', 'BLEND');

-- CreateEnum
CREATE TYPE "FormalityLevel" AS ENUM ('CASUAL', 'SMART_CASUAL', 'BUSINESS_CASUAL', 'BUSINESS_FORMAL', 'BLACK_TIE');

-- CreateEnum
CREATE TYPE "Season" AS ENUM ('SPRING', 'SUMMER', 'FALL', 'WINTER', 'ALL_SEASON');

-- CreateEnum
CREATE TYPE "WeatherSuitability" AS ENUM ('COLD', 'MILD', 'WARM', 'HOT', 'RAIN', 'WIND');

-- CreateEnum
CREATE TYPE "OccasionType" AS ENUM ('WORK', 'DATE_NIGHT', 'CASUAL_OUTING', 'FORMAL_EVENT', 'TRAVEL', 'LOUNGE', 'ATHLETIC', 'GALA', 'PARTY');

-- CreateEnum
CREATE TYPE "GenerationSource" AS ENUM ('DETERMINISTIC_ENGINE', 'MANUAL_BUILDER', 'STYLING_RULE', 'CUSTOM_TEMPLATE');

-- CreateEnum
CREATE TYPE "RuleType" AS ENUM ('COLOR_HARMONY', 'SILHOUETTE_PROPORTION', 'FORMALITY_MATCH', 'TEXTURE_COMPATIBILITY', 'WEATHER_APPROPRIATENESS', 'LAYER_ORDER', 'CATEGORY_MUTEX');

-- CreateEnum
CREATE TYPE "StylingTipType" AS ENUM ('TUCK', 'ROLL', 'BUTTON', 'LAYER', 'ACCESSORIZE', 'PROPORTION', 'COLOR_ACCENT');

-- CreateEnum
CREATE TYPE "AvatarGender" AS ENUM ('MALE', 'FEMALE', 'ANDROGYNOUS');

-- CreateEnum
CREATE TYPE "TimeOfDay" AS ENUM ('MORNING', 'AFTERNOON', 'EVENING', 'ALL_DAY');

-- CreateEnum
CREATE TYPE "ItemStatus" AS ENUM ('AVAILABLE', 'LAUNDRY', 'UNAVAILABLE', 'ARCHIVED');

-- CreateTable
CREATE TABLE "app_users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "app_users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_profiles" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "displayName" TEXT,
    "bio" TEXT,
    "genderPreference" "GenderPreference" DEFAULT 'UNISEX',
    "aesthetic" "AestheticType" DEFAULT 'MINIMALIST',
    "favoriteColors" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "lifestyle" TEXT,
    "bodyShape" "BodyShape",
    "skinTone" TEXT,
    "heightCm" DOUBLE PRECISION,
    "weightKg" DOUBLE PRECISION,
    "preferredFit" "PreferredFit" DEFAULT 'REGULAR',
    "city" TEXT,
    "country" TEXT,
    "onboardingCompleted" BOOLEAN NOT NULL DEFAULT false,
    "onboardingStep" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wardrobe_items" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" "GarmentCategory" NOT NULL,
    "subCategory" TEXT NOT NULL,
    "brand" TEXT,
    "size" TEXT,
    "colorPrimary" TEXT NOT NULL,
    "colorSecondary" TEXT,
    "pattern" "GarmentPattern" NOT NULL DEFAULT 'SOLID',
    "material" "GarmentMaterial" NOT NULL DEFAULT 'COTTON',
    "fit" "PreferredFit" DEFAULT 'REGULAR',
    "style" "AestheticType" DEFAULT 'SMART_CASUAL',
    "formality" "FormalityLevel" NOT NULL DEFAULT 'CASUAL',
    "seasonality" "Season"[],
    "occasions" "OccasionType"[] DEFAULT ARRAY['CASUAL_OUTING']::"OccasionType"[],
    "weatherSuitability" "WeatherSuitability"[],
    "status" "ItemStatus" NOT NULL DEFAULT 'AVAILABLE',
    "imageUrl" TEXT,
    "storagePath" TEXT,
    "thumbnailUrl" TEXT,
    "isArchived" BOOLEAN NOT NULL DEFAULT false,
    "isFavorite" BOOLEAN NOT NULL DEFAULT false,
    "wearCount" INTEGER NOT NULL DEFAULT 0,
    "lastWornAt" TIMESTAMP(3),
    "purchasePrice" DECIMAL(10,2),
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "wardrobe_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "outfits" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "occasion" "OccasionType" NOT NULL DEFAULT 'CASUAL_OUTING',
    "formality" "FormalityLevel" NOT NULL DEFAULT 'CASUAL',
    "season" "Season" NOT NULL DEFAULT 'ALL_SEASON',
    "generationSource" "GenerationSource" NOT NULL DEFAULT 'DETERMINISTIC_ENGINE',
    "compatibilityScore" DOUBLE PRECISION,
    "colorHarmonyScore" DOUBLE PRECISION,
    "styleBalanceScore" DOUBLE PRECISION,
    "isFavorite" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "outfits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "outfit_items" (
    "id" TEXT NOT NULL,
    "outfitId" TEXT NOT NULL,
    "wardrobeItemId" TEXT NOT NULL,
    "slot" "GarmentSlot" NOT NULL,
    "layerIndex" INTEGER NOT NULL DEFAULT 0,
    "isRequired" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "outfit_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "style_rules" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "name" TEXT NOT NULL,
    "ruleType" "RuleType" NOT NULL,
    "priority" INTEGER NOT NULL DEFAULT 10,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "conditions" JSONB NOT NULL,
    "actions" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "style_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "styling_instructions" (
    "id" TEXT NOT NULL,
    "outfitId" TEXT NOT NULL,
    "garmentSlot" "GarmentSlot" NOT NULL,
    "instruction" TEXT NOT NULL,
    "tipType" "StylingTipType" NOT NULL DEFAULT 'LAYER',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "styling_instructions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "avatar_profiles" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "gender" "AvatarGender" NOT NULL DEFAULT 'ANDROGYNOUS',
    "meshType" TEXT NOT NULL DEFAULT 'stylized_v1',
    "skinColor" TEXT NOT NULL DEFAULT '#f2d6c1',
    "hairStyle" TEXT NOT NULL DEFAULT 'classic_taper',
    "hairColor" TEXT NOT NULL DEFAULT '#2c221e',
    "eyeColor" TEXT NOT NULL DEFAULT '#4a3728',
    "heightScale" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "shoulderWidth" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "waistWidth" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "hipWidth" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "baseModelUrl" TEXT,
    "isDefault" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "avatar_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "garment_assets" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" "GarmentCategory" NOT NULL,
    "slot" "GarmentSlot" NOT NULL,
    "gender" "AvatarGender" NOT NULL DEFAULT 'ANDROGYNOUS',
    "modelFileUrl" TEXT NOT NULL,
    "thumbnailUrl" TEXT,
    "textureMapUrl" TEXT,
    "normalMapUrl" TEXT,
    "roughnessMapUrl" TEXT,
    "supportedBones" TEXT[],
    "scaleAdjustment" JSONB,
    "offsetAdjustment" JSONB,
    "isSystemAsset" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "garment_assets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wardrobe_garment_mappings" (
    "id" TEXT NOT NULL,
    "wardrobeItemId" TEXT NOT NULL,
    "garmentAssetId" TEXT NOT NULL,
    "primaryColorOverride" TEXT,
    "secondaryColorOverride" TEXT,
    "textureOverrideUrl" TEXT,
    "roughness" DOUBLE PRECISION DEFAULT 0.7,
    "metalness" DOUBLE PRECISION DEFAULT 0.1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "wardrobe_garment_mappings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "saved_collections" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "isPrivate" BOOLEAN NOT NULL DEFAULT true,
    "coverImageUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "saved_collections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "saved_outfits" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "outfitId" TEXT NOT NULL,
    "collectionId" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "saved_outfits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "calendar_entries" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "outfitId" TEXT NOT NULL,
    "scheduledDate" TIMESTAMP(3) NOT NULL,
    "timeOfDay" "TimeOfDay" NOT NULL DEFAULT 'ALL_DAY',
    "occasion" TEXT,
    "isWorn" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "calendar_entries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "app_users_email_key" ON "app_users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "user_profiles_userId_key" ON "user_profiles"("userId");

-- CreateIndex
CREATE INDEX "user_profiles_userId_idx" ON "user_profiles"("userId");

-- CreateIndex
CREATE INDEX "wardrobe_items_userId_category_idx" ON "wardrobe_items"("userId", "category");

-- CreateIndex
CREATE INDEX "wardrobe_items_userId_formality_idx" ON "wardrobe_items"("userId", "formality");

-- CreateIndex
CREATE INDEX "wardrobe_items_userId_status_idx" ON "wardrobe_items"("userId", "status");

-- CreateIndex
CREATE INDEX "wardrobe_items_userId_isArchived_idx" ON "wardrobe_items"("userId", "isArchived");

-- CreateIndex
CREATE INDEX "outfits_userId_formality_idx" ON "outfits"("userId", "formality");

-- CreateIndex
CREATE INDEX "outfits_userId_occasion_idx" ON "outfits"("userId", "occasion");

-- CreateIndex
CREATE INDEX "outfits_userId_createdAt_idx" ON "outfits"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "outfit_items_outfitId_slot_idx" ON "outfit_items"("outfitId", "slot");

-- CreateIndex
CREATE INDEX "outfit_items_wardrobeItemId_idx" ON "outfit_items"("wardrobeItemId");

-- CreateIndex
CREATE INDEX "style_rules_userId_ruleType_idx" ON "style_rules"("userId", "ruleType");

-- CreateIndex
CREATE INDEX "style_rules_isActive_priority_idx" ON "style_rules"("isActive", "priority");

-- CreateIndex
CREATE INDEX "styling_instructions_outfitId_idx" ON "styling_instructions"("outfitId");

-- CreateIndex
CREATE INDEX "avatar_profiles_userId_isDefault_idx" ON "avatar_profiles"("userId", "isDefault");

-- CreateIndex
CREATE INDEX "garment_assets_category_slot_gender_idx" ON "garment_assets"("category", "slot", "gender");

-- CreateIndex
CREATE UNIQUE INDEX "wardrobe_garment_mappings_wardrobeItemId_key" ON "wardrobe_garment_mappings"("wardrobeItemId");

-- CreateIndex
CREATE INDEX "wardrobe_garment_mappings_garmentAssetId_idx" ON "wardrobe_garment_mappings"("garmentAssetId");

-- CreateIndex
CREATE INDEX "saved_collections_userId_isPrivate_idx" ON "saved_collections"("userId", "isPrivate");

-- CreateIndex
CREATE INDEX "saved_outfits_userId_outfitId_idx" ON "saved_outfits"("userId", "outfitId");

-- CreateIndex
CREATE INDEX "saved_outfits_collectionId_idx" ON "saved_outfits"("collectionId");

-- CreateIndex
CREATE INDEX "calendar_entries_userId_scheduledDate_idx" ON "calendar_entries"("userId", "scheduledDate");

-- CreateIndex
CREATE INDEX "calendar_entries_outfitId_idx" ON "calendar_entries"("outfitId");

-- AddForeignKey
ALTER TABLE "user_profiles" ADD CONSTRAINT "user_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "app_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wardrobe_items" ADD CONSTRAINT "wardrobe_items_userId_fkey" FOREIGN KEY ("userId") REFERENCES "app_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "outfits" ADD CONSTRAINT "outfits_userId_fkey" FOREIGN KEY ("userId") REFERENCES "app_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "outfit_items" ADD CONSTRAINT "outfit_items_outfitId_fkey" FOREIGN KEY ("outfitId") REFERENCES "outfits"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "outfit_items" ADD CONSTRAINT "outfit_items_wardrobeItemId_fkey" FOREIGN KEY ("wardrobeItemId") REFERENCES "wardrobe_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "style_rules" ADD CONSTRAINT "style_rules_userId_fkey" FOREIGN KEY ("userId") REFERENCES "app_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "styling_instructions" ADD CONSTRAINT "styling_instructions_outfitId_fkey" FOREIGN KEY ("outfitId") REFERENCES "outfits"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "avatar_profiles" ADD CONSTRAINT "avatar_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "app_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wardrobe_garment_mappings" ADD CONSTRAINT "wardrobe_garment_mappings_wardrobeItemId_fkey" FOREIGN KEY ("wardrobeItemId") REFERENCES "wardrobe_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wardrobe_garment_mappings" ADD CONSTRAINT "wardrobe_garment_mappings_garmentAssetId_fkey" FOREIGN KEY ("garmentAssetId") REFERENCES "garment_assets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saved_collections" ADD CONSTRAINT "saved_collections_userId_fkey" FOREIGN KEY ("userId") REFERENCES "app_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saved_outfits" ADD CONSTRAINT "saved_outfits_userId_fkey" FOREIGN KEY ("userId") REFERENCES "app_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saved_outfits" ADD CONSTRAINT "saved_outfits_outfitId_fkey" FOREIGN KEY ("outfitId") REFERENCES "outfits"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saved_outfits" ADD CONSTRAINT "saved_outfits_collectionId_fkey" FOREIGN KEY ("collectionId") REFERENCES "saved_collections"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "calendar_entries" ADD CONSTRAINT "calendar_entries_userId_fkey" FOREIGN KEY ("userId") REFERENCES "app_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "calendar_entries" ADD CONSTRAINT "calendar_entries_outfitId_fkey" FOREIGN KEY ("outfitId") REFERENCES "outfits"("id") ON DELETE CASCADE ON UPDATE CASCADE;

