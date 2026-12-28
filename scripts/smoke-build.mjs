// Exercise the built site (including lazy chunks), not a second implementation.
import assert from "node:assert/strict"
import { mkdir } from "node:fs/promises"
import path from "node:path"
import { chromium, expect } from "@playwright/test"
import { preview } from "vite"

const server = await preview({
  preview: { host: "127.0.0.1", port: 0, open: false },
  logLevel: "error",
})
const address = server.httpServer.address()
const origin = "http://127.0.0.1:" + address.port
let browser
try {
  browser = await chromium.launch({
    executablePath:
      process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
  })
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    reducedMotion: "reduce",
  })
  const errors = []
  page.on("pageerror", (err) => errors.push(err.message))
  page.on("response", (response) => {
    if (response.url().startsWith(origin) && response.status() >= 400)
      errors.push(response.status() + " " + response.url())
  })
  const lessons = [
    "binary-search",
    "house-robber",
    "maximum-depth",
    "graph-bfs",
    "sliding-window-maximum",
    "coin-change",
    "heap-top-k",
    "tree-dfs-traversal",
    "rotting-oranges",
    "word-break",
  ]
  for (const slug of lessons) {
    await page.goto(origin + "/lessons/" + slug)
    await expect(
      page.getByRole("button", { name: "Predict", exact: true })
    ).toBeEnabled()
    await page.getByRole("button", { name: "Predict", exact: true }).click()
    const choices = page.getByRole("group", { name: "Choose a prediction" })
    await choices.getByRole("button").first().click()
    await expect(page.getByRole("status")).toContainText(/Correct|Not quite/)
    await page.getByRole("button", { name: "Exit practice" }).click()
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollHeight <= innerHeight + 1
      ),
      slug + ": page overflow"
    )
  }
  await page.getByRole("button", { name: "Last frame", exact: true }).click()
  await expect(page.getByTestId("stage-primary-region")).toContainText(
    "ab | cd"
  )
  if (process.env.GREENFIELD_SCREENSHOTS) {
    const dir = path.resolve(process.env.GREENFIELD_SCREENSHOTS)
    await mkdir(dir, { recursive: true })
    await page.screenshot({
      path: path.join(dir, "word-break-result.png"),
      animations: "disabled",
    })
    await page.getByRole("button", { name: "Predict", exact: true }).click()
    await page.screenshot({
      path: path.join(dir, "word-break-practice.png"),
      animations: "disabled",
    })
    await page.getByRole("button", { name: "Exit practice" }).click()
    await page.getByRole("button", { name: "Study map", exact: true }).click()
    await expect(page.getByRole("dialog", { name: "Study map" })).toBeVisible()
    await page.screenshot({
      path: path.join(dir, "study-map.png"),
      animations: "disabled",
    })
    await page.getByRole("button", { name: "Close study map" }).click()
    await expect(page.getByRole("dialog")).toBeHidden()
    await page.setViewportSize({ width: 390, height: 844 })
    await page.getByRole("button", { name: "Predict", exact: true }).click()
    await page.screenshot({
      path: path.join(dir, "word-break-mobile.png"),
      animations: "disabled",
    })
    await page.getByRole("button", { name: "Exit practice" }).click()
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      390
    )
  }
  await page.goto(origin + "/?audit=primitives")
  await expect(
    page.getByRole("heading", { name: /composition audit: search stage/i })
  ).toBeVisible()
  assert.deepEqual(errors, [], "Errors from the production browser")
  console.log(
    "Production smoke passed: 10 direct routes, their live prediction/evidence frames, segmentation witness, author audit, no page errors or failed local assets."
  )
} finally {
  if (browser) await browser.close()
  await new Promise((resolve) => server.httpServer.close(resolve))
}
