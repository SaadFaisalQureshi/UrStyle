import { test, expect } from "@playwright/test";

const shirtId = "c851ea43-4d0c-40b9-ac54-d07e040e0101";
const outfitId = "c851ea43-4d0c-40b9-ac54-d07e040e0201";
const item = {
  id: shirtId, name: "Linen Shirt", category: "TOP", subCategory: "Shirts",
  colorPrimary: "#FAFAF8", pattern: "SOLID", material: "LINEN", fit: "REGULAR",
  style: "SMART_CASUAL", formality: "BUSINESS_FORMAL", seasonality: ["ALL_SEASON"],
  occasions: ["WORK"], status: "AVAILABLE", isFavorite: false, wearCount: 0,
  createdAt: "2026-11-01T00:00:00.000Z",
};

test.describe("Stabilization workflows", () => {
  test.skip(Boolean(process.env.PLAYWRIGHT_TEST_BASE_URL), "Uses local API fixtures");

  test.beforeEach(async ({ page }) => {
    await page.route("**/api/onboarding", (route) =>
      route.fulfill({ json: { onboardingCompleted: true, profile: { displayName: "Fixture" } } })
    );
  });

  test("Builder changes every formality with empty and populated selections", async ({ page }) => {
    let garments: Array<typeof item> = [];
    await page.route("**/api/wardrobe?*", (route) =>
      route.fulfill({ json: { items: garments, total: garments.length } })
    );
    const formality = page.getByLabel("Formality");
    const options = ["CASUAL", "SMART_CASUAL", "BUSINESS_CASUAL", "BUSINESS_FORMAL"];
    await page.goto("/builder");
    for (const option of options) {
      await formality.selectOption(option);
      await expect(formality).toHaveValue(option);
    }
    garments = [
      item,
      { ...item, id: "trousers", name: "Tailored Trousers", category: "BOTTOM", subCategory: "Trousers" },
      { ...item, id: "loafers", name: "Leather Loafers", category: "FOOTWEAR", subCategory: "Loafers" },
    ];
    await page.reload();
    await expect(page.getByText("Linen Shirt", { exact: true }).first()).toBeVisible();
    for (const option of options) {
      await formality.selectOption(option);
      await expect(page.getByText("Formality (15%)")).toBeVisible();
    }
  });

  test("Wardrobe uploads a private image reference, edits and removes a garment", async ({ page }) => {
    let garments: Array<typeof item & { storagePath?: string }> = [];
    const path = "fixture/garment.png";
    const image = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a4xUAAAAASUVORK5CYII=", "base64");
    await page.route("**/api/wardrobe?*", (route) =>
      route.fulfill({ json: { items: garments, total: garments.length } })
    );
    await page.route("**/api/wardrobe/upload", (route) => route.fulfill({ json: { storagePath: path } }));
    await page.route(`**/api/wardrobe/${shirtId}/image`, (route) =>
      route.fulfill({ body: image, contentType: "image/png" })
    );
    await page.route("**/api/wardrobe", (route) => {
      const payload = route.request().postDataJSON();
      expect(payload.storagePath).toBe(path);
      expect(payload.imageUrl).toBeUndefined();
      garments = [{ ...item, ...payload }];
      return route.fulfill({ status: 201, json: garments[0] });
    });
    await page.route(`**/api/wardrobe/${shirtId}`, (route) => {
      if (route.request().method() === "DELETE") {
        garments = [];
        return route.fulfill({ json: { success: true } });
      }
      garments = [{ ...garments[0], ...route.request().postDataJSON() }];
      return route.fulfill({ json: garments[0] });
    });
    await page.goto("/wardrobe?action=new");
    await page.getByPlaceholder(/Double-Breasted Wool Blazer/).fill(item.name);
    await page.locator("input[type=file]").setInputFiles({ name: "garment.png", mimeType: "image/png", buffer: image });
    await page.getByRole("button", { name: "Save to Wardrobe" }).click();
    await expect(page.getByRole("img", { name: item.name })).toHaveAttribute("src", `/api/wardrobe/${shirtId}/image`);
    await page.goto("/wardrobe");
    await page.getByText(item.name, { exact: true }).click();
    await page.getByRole("button", { name: /Edit/i }).first().click();
    const editName = page.getByPlaceholder(/Double-Breasted Wool Blazer/);
    await expect(editName).toHaveValue(item.name);
    await editName.clear();
    await editName.fill("Renamed Linen Shirt");
    await expect(editName).toHaveValue("Renamed Linen Shirt");
    await page.getByRole("button", { name: "Update Garment" }).click();
    await page.getByText("Renamed Linen Shirt", { exact: true }).click();
    await page.getByRole("button", { name: "Remove garment from wardrobe" }).click();
    await page.getByRole("button", { name: "Confirm Delete" }).click();
    await expect(page.getByText("Renamed Linen Shirt", { exact: true })).toHaveCount(0);
  });

  test("Reopening a saved outfit uses its stored garment and slot", async ({ page }) => {
    await page.route("**/api/wardrobe?*", (route) => route.fulfill({ json: { items: [], total: 0 } }));
    await page.route("**/api/collections", (route) => route.fulfill({ json: { collections: [] } }));
    await page.route("**/api/outfits", (route) => route.fulfill({ json: { savedOutfits: [{
      id: "bookmark-1", outfit: {
        id: outfitId, title: "Saved Linen Look", occasion: "WORK", formality: "BUSINESS_FORMAL",
        items: [{ slot: "INNER_TOP", wardrobeItemId: shirtId, wardrobeItem: item }],
      },
    }] } }));
    await page.route(`**/api/outfits/${outfitId}`, (route) => route.fulfill({ json: {
      id: outfitId, title: "Saved Linen Look", items: [{ slot: "INNER_TOP", wardrobeItem: item }],
    } }));
    await page.goto("/saved-outfits");
    await page.locator(`a[href="/studio?outfitId=${outfitId}"]`).click();
    await expect(page).toHaveURL(new RegExp(outfitId), { timeout: 12_000 });
    await page.getByRole("button", { name: "2D Fallback" }).click();
    await expect(page.getByText(item.name, { exact: true }).first()).toBeVisible();
  });

  test("Anonymous callers cannot open private image and persistence APIs", async ({ request }) => {
    const checks = [
      request.get(`/api/wardrobe/${shirtId}/image`),
      request.get(`/api/outfits/${outfitId}`),
      request.get("/api/user/profile"),
      request.get("/api/collections"),
      request.post("/api/calendar/worn", { data: { date: "2026-12-12", outfitId } }),
      request.patch(`/api/wardrobe/${shirtId}`, { data: { isFavorite: true } }),
    ];
    for (const response of await Promise.all(checks)) expect(response.status()).toBe(401);
  });

  test("Calendar schedules a look, marks it worn and reloads the entry", async ({ page }) => {
    const outfit = {
      id: outfitId, title: "Work Linen", occasion: "WORK",
      items: [{ slot: "INNER_TOP", wardrobeItem: item }],
    };
    let entries: Array<{ id: string; isWorn: boolean }> = [];
    await page.route("**/api/outfits", (route) =>
      route.fulfill({ json: { savedOutfits: [{ outfit }] } })
    );
    await page.route("**/api/calendar?*", (route) => route.fulfill({ json: { entries } }));
    await page.route("**/api/calendar", (route) => {
      const scheduled = route.request().postDataJSON();
      entries = [{ ...scheduled, id: "plan-1", outfit, isWorn: false }];
      return route.fulfill({ status: 201, json: entries[0] });
    });
    await page.route("**/api/calendar/plan-1", (route) => {
      entries = [{ ...entries[0], ...route.request().postDataJSON() }];
      return route.fulfill({ json: entries[0] });
    });
    await page.goto("/calendar");
    await page.getByRole("button", { name: "Schedule Look" }).click();
    await expect(page.getByRole("option", { name: /Work Linen/i })).toHaveCount(1);
    await page.getByRole("button", { name: "Schedule Outfit", exact: true }).click();
    await expect(page.getByText("Work Linen", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Mark as worn", exact: true }).click();
    await page.reload();
    await expect(page.getByRole("button", { name: "Mark as unworn", exact: true })).toHaveCount(1);
  });

  test("A collection can be created, renamed and reopened", async ({ page }) => {
    let collections: Array<{ id: string; name: string; savedOutfits: [] }> = [];
    await page.route("**/api/collections", (route) => {
      if (route.request().method() === "POST") {
        collections = [{ ...route.request().postDataJSON(), id: "work-capsule", savedOutfits: [] }];
        return route.fulfill({ status: 201, json: collections[0] });
      }
      return route.fulfill({ json: { collections } });
    });
    await page.route("**/api/collections/work-capsule", (route) => {
      collections = [{ ...collections[0], ...route.request().postDataJSON() }];
      return route.fulfill({ json: collections[0] });
    });
    await page.route("**/api/outfits?collectionId=work-capsule", (route) =>
      route.fulfill({ json: { savedOutfits: [] } })
    );
    await page.goto("/collections");
    await page.getByRole("button", { name: "New Collection" }).click();
    const name = page.getByPlaceholder(/Paris Fashion Week/);
    await name.fill("Work Capsule");
    await page.getByRole("button", { name: "Create Collection" }).click();
    await expect(page.getByText("Work Capsule", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Edit", exact: true }).click();
    await name.fill("Office Capsule");
    await page.getByRole("button", { name: "Save Collection" }).click();
    await expect(page.getByText("Office Capsule", { exact: true })).toBeVisible();
    await page.locator('a[href="/saved-outfits?collectionId=work-capsule"]').click();
    await expect(page.getByRole("heading", { name: "Office Capsule" })).toBeVisible();
  });

  test("Settings changes survive a page reload", async ({ page }) => {
    let profile = { displayName: "Before Update" };
    await page.route("**/api/user/profile", (route) => {
      if (route.request().method() === "PATCH") {
        profile = { ...profile, ...route.request().postDataJSON() };
      }
      return route.fulfill({ json: { user: { email: "fixture@example.invalid" }, profile } });
    });
    await page.goto("/settings");
    const displayName = page.getByPlaceholder("e.g. Julian Laurent");
    await expect(displayName).toHaveValue("Before Update");
    await displayName.fill("After Update");
    await page.getByRole("button", { name: "Save Changes" }).click();
    await expect(page.getByRole("button", { name: "Saved to Database" })).toBeVisible();
    await page.reload();
    await expect(displayName).toHaveValue("After Update");
  });

  test("Business Formal generation sends the selected style and shows save failures", async ({ page }) => {
    let selectedStyle = "";
    let saves = 0;
    await page.route("**/api/outfits/generate", (route) => {
      selectedStyle = route.request().postDataJSON().preferredStyle;
      return route.fulfill({ json: {
        outfits: selectedStyle === "BUSINESS_FORMAL" ? [{
          id: "fixture-outfit", title: "Business Linen Look", description: "Fixture",
          occasion: "WORK", styleLabel: "Business Formal", season: "ALL_SEASON",
          score: { compositeScore: 0.9, colorScore: 0.9, styleScore: 0.9 },
          colorPalette: [item.colorPrimary],
          stylingAdvice: { summary: "Wear to the office", shirtTuck: "Tuck", footwearPairing: "Loafers", beltRecommendation: "Leather belt" },
          items: [{ slot: "INNER_TOP", layerIndex: 0, item }],
        }] : [],
      } });
    });
    await page.route("**/api/outfits", (route) => {
      saves++;
      expect(route.request().postDataJSON().items[0].wardrobeItemId).toBe(shirtId);
      return route.fulfill(saves === 1
        ? { status: 503, json: { error: "Could not save this look." } }
        : { status: 201, json: { id: "saved-fixture" } });
    });
    await page.goto("/outfits");
    await page.getByRole("button", { name: "Business Formal", exact: true }).click();
    await expect(page.getByText("Business Linen Look", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Save Look" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Could not save this look." })).toBeVisible();
    await page.getByRole("button", { name: "Save Look" }).click();
    await expect(page.getByRole("button", { name: "Saved", exact: true })).toBeVisible();
    expect(saves).toBe(2);
  });
});
