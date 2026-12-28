import { expect, test } from "@playwright/test"

test("prediction practice reveals the real frame, rehearses misses and persists a review record", async ({
  page,
}) => {
  await page.goto("/lessons/word-break")
  await page.getByRole("button", { name: "Predict", exact: true }).click()
  const coach = page.getByRole("region", { name: "Prediction practice" })
  const timeline = page.locator('input[aria-label="Timeline"]')
  const choices = coach.getByRole("group", { name: "Choose a prediction" })
  const before = await timeline.inputValue()
  await page.keyboard.press("ArrowRight")
  await expect(timeline).toHaveValue(before)
  let answered = 0
  while (answered < 5) {
    await expect(choices).toBeVisible()
    const previous = Number(await timeline.inputValue())
    // Deliberately accept the first non-dictionary slice.
    await choices.getByRole("button").first().click()
    await expect(coach.getByRole("status")).toBeVisible()
    expect(Number(await timeline.inputValue())).toBeGreaterThan(previous)
    const finish = coach.getByRole("button", { name: "See results" })
    answered += 1
    if (await finish.count()) {
      await finish.click()
      break
    }
    await coach.getByRole("button", { name: "Next prediction" }).click()
  }
  expect(answered).toBeGreaterThanOrEqual(2)
  await expect(
    coach.getByRole("heading", { name: /of .* correct/i })
  ).toBeVisible()
  await coach.getByRole("button", { name: /Review missed/ }).click()
  await expect(choices).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(coach).toBeHidden()
  await expect(
    page.getByRole("button", { name: "Predict", exact: true })
  ).toBeFocused()
  await page.reload()
  await page.getByRole("button", { name: "Study map", exact: true }).click()
  const map = page.getByRole("dialog", { name: "Study map" })
  await expect(
    map
      .getByRole("complementary", { name: "Practice and review" })
      .getByRole("button", { name: /Word Break/ })
  ).toBeVisible()
  await map.getByRole("button", { name: /House Robber/ }).click()
  await expect(page).toHaveURL(/\/lessons\/house-robber$/)
  await expect(
    page.getByRole("heading", { name: "House Values", exact: true })
  ).toBeVisible()
})

test("exact-input frame pins resume a trace without overwriting existing player preferences", async ({
  page,
}) => {
  await page.goto("/lessons/word-break")
  await page.getByRole("button", { name: "Next frame", exact: true }).click()
  await page.getByRole("button", { name: "Pin current step" }).click()
  await page.reload()
  await expect(page.getByRole("slider", { name: "Timeline" })).toHaveValue("0")
  await page.getByRole("button", { name: "Pin 2", exact: true }).click()
  await expect(page.getByRole("slider", { name: "Timeline" })).toHaveValue("1")
  await page.getByRole("button", { name: "Custom input", exact: true }).click()
  const dialog = page.getByRole("dialog", { name: "Preset Studio" })
  await dialog
    .getByLabel("Custom input editor")
    .fill(JSON.stringify({ s: "", wordDict: [] }))
  await dialog
    .getByRole("button", { name: "Apply custom input", exact: true })
    .click()
  await expect(
    page.getByRole("button", { name: "Pin 2", exact: true })
  ).toHaveCount(0)
  await expect(
    page.getByRole("button", { name: "Predict", exact: true })
  ).toBeDisabled()
  await page.getByRole("button", { name: "Last frame", exact: true }).click()
  await page
    .getByTestId("reference-column")
    .getByRole("button", { name: "State", exact: true })
    .click()
  const state = page.getByTestId("support-primitives-region")
  await expect(state).toBeVisible()
  await expect(state).toContainText(/true/i)
})

test("practice is available when browser storage is disabled", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("Blocked", "SecurityError")
      },
    })
  })
  await page.goto("/lessons/binary-search")
  await page.getByRole("button", { name: "Predict", exact: true }).click()
  await expect(
    page.getByRole("group", { name: "Choose a prediction" })
  ).toBeVisible()
})

test("phone workspace keeps the visualization first and exposes source, presets and practice without horizontal page scroll", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/lessons/word-break")
  await expect(
    page.getByRole("heading", { name: "Prefix boundaries", exact: true })
  ).toBeVisible()
  await expect(page.getByTestId("reference-column")).toBeHidden()
  await expect(
    page.locator(".field-instruction [data-active-source]")
  ).toBeVisible()
  await expect(page.locator(".lab-mobile-caption")).toBeVisible()
  await page.getByRole("button", { name: "Code & state" }).click()
  await expect(page.getByTestId("reference-column")).toBeVisible()
  await expect(
    page.getByRole("button", { name: "Full source", exact: true })
  ).toHaveAttribute("aria-pressed", "true")
  await expect(
    page.getByRole("region", { name: "Source listing", exact: true })
  ).toBeVisible()
  await page.getByRole("button", { name: "Trace", exact: true }).click()
  await page.getByRole("button", { name: "Workspace actions" }).click()
  await page.getByRole("option", { name: /Open custom input/i }).click()
  const dialog = page.getByRole("dialog", { name: "Preset Studio" })
  await expect(dialog.getByLabel("Custom input editor")).toBeVisible()
  await page.keyboard.press("Escape")
  await page.getByRole("button", { name: "Study map", exact: true }).click()
  const map = page.getByRole("dialog", { name: "Study map" })
  const box = await map.boundingBox()
  expect(box && box.x >= 0 && box.x + box.width <= 391).toBeTruthy()
  await map.getByRole("button", { name: "Close study map" }).click()
  await page.getByRole("button", { name: "Predict", exact: true }).click()
  await expect(
    page.getByRole("group", { name: "Choose a prediction" })
  ).toBeVisible()
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth)
  ).toBeLessThanOrEqual(390)
  expect(
    await page.evaluate(() => document.documentElement.scrollHeight)
  ).toBeLessThanOrEqual(845)
})
