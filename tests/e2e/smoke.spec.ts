import { expect, test } from "@playwright/test"
import {
  customInputEditor,
  expectRuntimeReady,
  openCustomInput,
  selectFooterOption,
  timelineSlider,
} from "./helpers/player"

test("loads the real lesson runtime and opens lesson audit", async ({
  page,
}) => {
  await page.goto("/")

  await expectRuntimeReady(page, "Search Interval", "State")

  await page.getByRole("button", { name: /audit/i }).click()

  await expect(
    page.getByText("Execution Context", { exact: true })
  ).toBeVisible()
  await expect(page.getByText("Frame Contract", { exact: true })).toBeVisible()
})

test("switches lessons and presets through the compact debugger controls", async ({
  page,
}) => {
  await page.goto("/")

  await selectFooterOption(page, "Lesson", "Graph BFS Frontier")
  await expectRuntimeReady(page, "Graph Frontier", "Frontier Queue")

  await selectFooterOption(page, "Preset", "Blocked Z")
  await openCustomInput(page)

  await expect(customInputEditor(page)).toContainText('"targetId": "Z"')
})

test("loads lessons from direct URLs and keeps browser navigation in sync", async ({
  page,
}) => {
  await page.goto("/lessons/graph-bfs")
  await expectRuntimeReady(page, "Graph Frontier", "Frontier Queue")

  await selectFooterOption(page, "Lesson", "House Robber")
  await expectRuntimeReady(page, "House Values", "DP State")

  await page.goBack()
  await expectRuntimeReady(page, "Graph Frontier", "Frontier Queue")
})

test("shows preset detail context before applying a scenario", async ({
  page,
}) => {
  await page.goto("/")

  await page.getByRole("button", { name: "Open preset studio" }).click()

  const dialog = page.getByRole("dialog", { name: "Preset Studio" })
  await expect(dialog).toBeVisible()
  await dialog.getByRole("button", { name: "Not Found", exact: true }).click()
  await expect(
    dialog.getByRole("button", { name: "Not Found", exact: true })
  ).toHaveAttribute("aria-pressed", "true")
  await expect(
    dialog.getByText(/The search exhausts the interval and returns -1/i)
  ).toBeVisible()
  await expect(dialog.getByLabel("Input JSON", { exact: true })).toContainText(
    '"target": 5'
  )
  await expect(dialog.getByRole("button", { name: "Run preset" })).toBeEnabled()
  await expect(timelineSlider(page)).toHaveValue("0")
})

test("surfaces custom input parse failures in the live runtime", async ({
  page,
}) => {
  await page.goto("/")

  await openCustomInput(page)
  await customInputEditor(page).fill("{")
  await page.getByRole("button", { name: /apply custom input/i }).click()

  await expect(
    page.getByText(/Binary search input must be valid JSON/i)
  ).toBeVisible()
  await expect(page.getByText(/Runtime failure/i)).toBeVisible()
})

test("navigates frames from lesson audit controls", async ({ page }) => {
  await page.goto("/")

  await expectRuntimeReady(page, "Search Interval", "State")
  await page.getByRole("button", { name: /audit/i }).click()

  const timeline = timelineSlider(page)
  await expect(timeline).toHaveValue("0")

  await page
    .getByRole("button", { name: "Inspect next frame", exact: true })
    .click()
  await expect(timeline).toHaveValue("1")

  await page
    .getByRole("button", { name: "Inspect previous frame", exact: true })
    .click()
  await expect(timeline).toHaveValue("0")
})

test("audits the live runtime through the audit timeline and primitive focus controls", async ({
  page,
}) => {
  await page.goto("/")

  await selectFooterOption(page, "Lesson", "Tree DFS Traversal with Stack")
  await expectRuntimeReady(page, "Traversal Tree", "DFS Stack")
  await page.getByRole("button", { name: /audit/i }).click()

  await expect(page.getByText("Issue Inbox", { exact: true })).toBeVisible()
  await expect(page.getByText("Event Timeline", { exact: true })).toBeVisible()
  await expect(page.getByRole("button", { name: /^warnings /i })).toBeVisible()

  await page
    .getByRole("button", { name: "Focus primitive", exact: true })
    .first()
    .click()
  await expect(
    page.locator("[data-selected-primitive='true']").first()
  ).toBeVisible()

  const timeline = timelineSlider(page)
  await expect(timeline).toHaveValue("0")

  await page
    .getByRole("button", { name: "Inspect", exact: true })
    .first()
    .click()
  await expect(timeline).toHaveValue("1")
})

test("opens the problem selector through the global hotkey", async ({
  page,
}) => {
  await page.goto("/")
  await expectRuntimeReady(page, "Search Interval", "State")

  await page.keyboard.press("E")
  const dialog = page.getByRole("dialog", { name: "Find algorithm" })
  await expect(dialog).toBeVisible()
  const search = dialog.getByRole("combobox", { name: "Find algorithm" })
  await expect(search).toBeFocused()
  await expect(dialog.getByRole("option")).toHaveCount(10)
  await search.press("ArrowDown")
  await expect(dialog.getByRole("option", { selected: true })).toHaveCount(1)
  await expect(search).toHaveAttribute(
    "aria-activedescendant",
    (await dialog.getByRole("option", { selected: true }).getAttribute("id")) ??
      ""
  )
  await search.fill("House Robber")
  await expect(
    dialog.getByRole("option", { name: "House Robber", exact: true })
  ).toBeVisible()
  await search.press("Enter")
  await expect(dialog).toBeHidden()
  await expectRuntimeReady(page, "House Values", "DP State")
})

test("ignores global shortcuts while editing custom input", async ({
  page,
}) => {
  await page.goto("/")
  await expectRuntimeReady(page, "Search Interval", "State")

  await openCustomInput(page)
  await customInputEditor(page).fill("{}")

  const timeline = timelineSlider(page)
  await expect(timeline).toHaveValue("0")

  await page.keyboard.press("Q")
  await page.keyboard.press("W")
  await page.keyboard.press("E")

  await expect(customInputEditor(page)).toBeFocused()
  await expect(timeline).toHaveValue("0")
  await expect(page.getByTestId("author-review-drawer")).toHaveCount(0)
  await expect(
    page.getByRole("dialog", { name: "Find algorithm" })
  ).toHaveCount(0)
})
