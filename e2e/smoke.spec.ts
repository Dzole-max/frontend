import { expect, test } from "@playwright/test";

/** Critical-flow smoke tests against the seeded demo data. */

test("home lists the demo study and panel", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Studies", exact: true })).toBeVisible();
  await expect(page.getByText("Concept test — Brew Zero instant coffee")).toBeVisible();
  await expect(page.getByText("US general population")).toBeVisible();
});

test("study page shows the Population View and results", async ({ page }) => {
  await page.goto("/");
  await page.getByText("Concept test — Brew Zero instant coffee").click();
  await expect(page.getByRole("heading", { name: "The population" })).toBeVisible();
  // 60 respondent dots
  await expect(page.getByRole("listbox", { name: "Panel respondents" }).getByRole("option")).toHaveCount(60);
  await expect(page.getByRole("heading", { name: "Results" })).toBeVisible();
  // Clicking a dot opens the persona panel with study answers
  await page.getByRole("listbox", { name: "Panel respondents" }).getByRole("option").first().click();
  await expect(page.getByText("Answers in this study")).toBeVisible();
});

test("audience builder previews distributions", async ({ page }) => {
  await page.goto("/panels/new");
  await expect(page.getByRole("heading", { name: "Define an audience" })).toBeVisible();
  await expect(page.getByText("Population preview")).toBeVisible();
  // Live preview renders the age distribution legend from the US file
  await expect(page.getByText("65+").first()).toBeVisible();
});

test("validation lab shows the demo report", async ({ page }) => {
  await page.goto("/validation");
  await expect(page.getByRole("heading", { name: "Validation lab" })).toBeVisible();
  await page.getByText("Coffee habits — national survey benchmark").click();
  await expect(page.getByText("Real vs synthetic")).toBeVisible();
  await expect(page.getByText("Calibration")).toBeVisible();
});
