import { expect, test } from "@playwright/test"

for (const [lesson, reducedMotion] of [
  ["graph-bfs", "no-preference"],
  ["rotting-oranges", "reduce"],
] as const) {
  test(`${lesson} endpoints track actual FIFO members with ${reducedMotion} motion`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion })
    await page.goto(`/lessons/${lesson}`)
    const queue = page.getByTestId("primitive-frontier-queue")
    const next = page.getByRole("button", { name: "Next frame", exact: true })
    const entries = () =>
      queue.locator("[data-queue-item-id]").evaluateAll((nodes) =>
        nodes.map((node) => ({
          id: node.getAttribute("data-queue-item-id"),
          label: node.querySelector(".mechanism-value")?.textContent,
          position: node.getAttribute("data-queue-position"),
          opacity: getComputedStyle(node).opacity,
        }))
      )
    let previous = await entries()
    let sawDequeue = false
    for (let i = 0; i < 50; i++) {
      await next.click()
      const current = await entries()
      if (previous.length >= 2 && current.length === previous.length - 1) {
        // No exit node, stale duplicate or faded remnant even on this first paint.
        expect(current.map((entry) => entry.label)).toEqual(
          previous.slice(1).map((entry) => entry.label)
        )
        expect(current.every((entry) => entry.opacity === "1")).toBe(true)
        const front = queue.locator('[data-queue-end="front"]')
        const back = queue.locator('[data-queue-end="back"]')
        await expect(front).toHaveCount(1)
        await expect(back).toHaveCount(1)
        expect(
          await front
            .locator("..")
            .locator("..")
            .getAttribute("data-queue-item-id")
        ).toBe(current[0].id)
        expect(
          await back
            .locator("..")
            .locator("..")
            .getAttribute("data-queue-item-id")
        ).toBe(current.at(-1)!.id)
        await expect.poll(entries).toEqual(current)
        sawDequeue = true
        break
      }
      previous = current
      if (await next.isDisabled()) break
    }
    expect(sawDequeue).toBe(true)
  })
}
