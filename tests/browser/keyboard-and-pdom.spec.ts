/**
 * Keyboard and screen-reader behavior that only exists in the assembled sim.
 * Run with: npx playwright test tests/browser
 */

import { expect, type Page, test } from "@playwright/test";

const PTOLEMAIC_URL = "/?screens=1&ea";
const CONFIGURATIONS_URL = "/?screens=2&ea";

/** Opens the sim; the returned list collects page errors, including failed assertions (?ea). */
async function open(page: Page, url: string): Promise<string[]> {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(url);
  await page.getByRole("button", { name: "Reset All" }).waitFor({ state: "attached" });
  return errors;
}

for (const planet of ["Observer's planet — drag to set time", "Target planet — drag to set time"]) {
  for (const key of ["ArrowRight", "Shift+ArrowRight"]) {
    test(`${key} on "${planet}" moves away from the opening opposition`, async ({ page }) => {
      const errors = await open(page, CONFIGURATIONS_URL);
      await expect(page.getByText(/Current time: 0\.00 years/)).toBeAttached();
      await page.getByText(planet, { exact: true }).focus();
      for (let i = 0; i < 10; i++) {
        await page.keyboard.press(key);
      }
      await expect(page.getByText(/Current time: 0\.00 years/)).toHaveCount(0);
      await expect(page.getByText(/Currently at opposition/)).toHaveCount(0);
      expect(errors).toEqual([]);
    });
  }
}

test("a focused timeline event keeps its focus and name while the timeline moves to it", async ({ page }) => {
  const errors = await open(page, CONFIGURATIONS_URL);
  await page.getByRole("button", { name: "Go to conjunction, 0.68 years", exact: true }).press("Enter");
  await expect(page.getByText(/Currently at conjunction/)).toBeAttached();

  // This one starts the next synodic cycle, which reorders the event buttons.
  const nextOpposition = page.getByRole("button", { name: "Go to opposition, 1.37 years", exact: true });
  await nextOpposition.press("Enter");
  await expect(page.getByText(/Current time: 1\.37 years\. Currently at opposition/)).toBeAttached();
  await expect(nextOpposition).toBeFocused();
  expect(errors).toEqual([]);
});

test("the Configurations summary gives orbit radii and elongation", async ({ page }) => {
  await open(page, CONFIGURATIONS_URL);
  await expect(
    page.getByText(
      "Observer's planet: Earth. Target planet: 2.40 AU orbit. Elongation of the target: 180.0 degrees. Current time: 0.00 years.",
    ),
  ).toBeAttached();
});

test("Step Forward advances the paused Ptolemaic screen, and the summary reports the planet", async ({ page }) => {
  const errors = await open(page, PTOLEMAIC_URL);
  const summary = page.getByText(/^Planet preset: Mars\. Superior planet/);
  await expect(summary).toContainText("the planet is in Aries, moving forward (eastward)");
  const step = page.getByRole("button", { name: "Step Forward" });
  for (let i = 0; i < 60; i++) {
    await step.press("Enter");
  }
  await expect(summary).toContainText("The animation is paused");
  await expect(summary).not.toContainText("the planet is in Aries");
  expect(errors).toEqual([]);
});

test("the Key panel's description follows the selected tab and Reset All", async ({ page }) => {
  const errors = await open(page, PTOLEMAIC_URL);
  const earth = page.getByText(/^Earth\. In Ptolemy's model/);
  const planet = page.getByText(/^The planet, which in this model/);
  await expect(earth).toBeAttached();
  await page.getByRole("button", { name: "Planet", exact: true }).press("Enter");
  await expect(planet).toBeAttached();
  await expect(earth).toHaveCount(0);
  await page.getByRole("button", { name: "Earth", exact: true }).press("Enter");
  await expect(earth).toBeAttached();
  await page.getByRole("button", { name: "Planet", exact: true }).press("Enter");
  await page.getByRole("button", { name: "Reset All" }).press("Enter");
  await expect(earth).toBeAttached();
  expect(errors).toEqual([]);
});
