import { test, expect } from "@playwright/test";

test.describe("StyleOS End-to-End User Experience", () => {
  test.beforeEach(async ({ page }) => {
    if (process.env.PLAYWRIGHT_TEST_BASE_URL) return;
    await page.route("**/api/wardrobe?*", (route) => route.fulfill({ json: { items: [], total: 0 } }));
    await page.route("**/api/onboarding", (route) => route.fulfill({ json: { onboardingCompleted: true } }));
  });

  test("1. Landing page loads with editorial typography and CTA", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/StyleOS/i);

    // Headline check
    const headline = page.getByRole("heading", { name: /Your Wardrobe\. Reimagined\./i });
    await expect(headline).toBeVisible();

    // CTA check
    const cta = page.getByRole("link", { name: /Build Your Wardrobe/i }).first();
    await expect(cta).toBeVisible();
  });

  test("2. Authentication routes render required input controls", async ({ page }) => {
    test.skip(Boolean(process.env.PLAYWRIGHT_STORAGE_STATE), "Requires a signed-out session");
    // Login
    await page.goto("/login");
    await expect(page.getByLabel(/Email/i)).toBeVisible();
    await expect(page.getByLabel(/Password/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /Sign In/i })).toBeVisible();

    // Register
    await page.goto("/register");
    await expect(page.getByLabel(/Email/i)).toBeVisible();
    await expect(page.getByLabel(/Password/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /Continue to Onboarding/i })).toBeVisible();

    await page.goto("/reset-password");
    await expect(page.getByLabel("New Password", { exact: true })).toBeVisible();
    await expect(page.getByLabel("Confirm New Password", { exact: true })).toBeVisible();
  });

  test("3. Digital Wardrobe displays category filters and empty/catalog state", async ({ page }) => {
    test.skip(Boolean(process.env.PLAYWRIGHT_TEST_BASE_URL && !process.env.PLAYWRIGHT_STORAGE_STATE), "Requires a signed-in session");
    await page.goto("/wardrobe");
    // Verify page title
    await expect(page.getByRole("heading", { name: /Digital Wardrobe/i })).toBeVisible();

    // Verify category tab buttons
    await expect(page.getByRole("button", { name: /All Pieces/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Tops/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Bottoms/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Footwear/i })).toBeVisible();
  });

  test("4. Custom Outfit Builder renders slot stages and action controls", async ({ page }) => {
    test.skip(Boolean(process.env.PLAYWRIGHT_TEST_BASE_URL && !process.env.PLAYWRIGHT_STORAGE_STATE), "Requires a signed-in session");
    await page.goto("/builder");
    await expect(page.getByRole("heading", { name: /Custom Outfit Builder/i })).toBeVisible();

    // Core garment slots
    for (const name of ["Top Garment", "Trousers & Bottoms", "Footwear"]) {
      await expect(page.getByText(name, { exact: true }).first()).toBeVisible();
    }

    // Send to studio button
    await expect(page.getByRole("button", { name: /Send to 3D Virtual Studio/i })).toBeVisible();
  });

  test("5. 3D Virtual Studio renders viewport, camera presets, and 2D fallback toggle", async ({ page, isMobile }) => {
    test.skip(Boolean(process.env.PLAYWRIGHT_TEST_BASE_URL && !process.env.PLAYWRIGHT_STORAGE_STATE), "Requires a signed-in session");
    await page.goto("/studio");
    await expect(page.getByRole("heading", { name: "3D Virtual Studio" })).toBeVisible();

    // Camera viewpoint controls
    if (!isMobile) {
      for (const name of ["Front", "Profile", "Back", "Reset"]) {
        await expect(page.getByRole("button", { name, exact: true })).toBeVisible();
      }
    }

    // Fallback toggle
    const toggle2D = page.getByRole("button", { name: "2D Fallback" });
    await expect(toggle2D).toBeVisible();

    // Toggle 2D mode
    await toggle2D.click();
    await expect(page.getByText("2D Fallback Composition")).toBeVisible();
    await expect(page.getByRole("button", { name: "Switch to 3D" })).toBeVisible();
  });

  test("Studio imports and saves a wardrobe item from a later inventory page", async ({ page }) => {
    test.skip(Boolean(process.env.PLAYWRIGHT_TEST_BASE_URL), "Uses local wardrobe fixtures");

    const top = {
      id: "0eb39d2c-40fc-4fd6-a40c-4f66480f3b37",
      name: "Linen Studio Shirt",
      category: "TOP",
      subCategory: "Shirts",
      colorPrimary: "#FFFFFF",
      fit: "REGULAR",
      material: "LINEN",
    };
    await page.route("**/api/wardrobe?*", (route) => {
      const offset = new URL(route.request().url()).searchParams.get("offset");
      return route.fulfill({
        json: {
          items: offset === "100"
            ? [top]
            : Array.from({ length: 100 }, (_, index) => ({ ...top, id: String(index) })),
          total: 101,
        },
      });
    });
    await page.route("**/api/custom-outfits", (route) => route.fulfill({ status: 201, json: {} }));

    await page.goto(`/studio?items=${top.id}`);
    await page.getByRole("button", { name: "2D Fallback" }).click();
    await expect(page.getByText(top.name).first()).toBeVisible();

    const request = page.waitForRequest("**/api/custom-outfits");
    await page.getByRole("button", { name: "Save 3D Look" }).click();
    expect((await request).postDataJSON().items).toEqual([
      { wardrobeItemId: top.id, slot: "INNER_TOP", layerIndex: 0 },
    ]);
    await expect(page.getByRole("button", { name: "Outfit Saved" })).toBeVisible();
  });

  test("6. Responsive mobile layout adjusts navigation cleanly", async ({ page, isMobile }) => {
    test.skip(!isMobile, "Mobile specific layout test");
    test.skip(Boolean(process.env.PLAYWRIGHT_TEST_BASE_URL && !process.env.PLAYWRIGHT_STORAGE_STATE), "Requires a signed-in session");
    await page.goto("/wardrobe");
    await expect(page.getByRole("heading", { name: /Digital Wardrobe/i })).toBeVisible();
    await page.getByRole("button", { name: "Toggle navigation" }).click();
    await page.getByRole("link", { name: "Outfit Calendar" }).click();
    await expect(page).toHaveURL(/\/calendar$/);
  });
});
