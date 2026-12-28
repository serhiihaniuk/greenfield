import { expect, test, type Page } from "@playwright/test"

async function pointerGaps(page: Page) {
  return page
    .locator('[data-testid^="pointer-stack-"] span[aria-label]')
    .evaluateAll((nodes) =>
      nodes.map((node) => {
        const anchor = node.parentElement!
        const box = node.getBoundingClientRect()
        const origin = anchor.getBoundingClientRect()
        const top = anchor.dataset.testid?.includes("-top-")
        return {
          label: node.getAttribute("aria-label"),
          top,
          verticalError: Math.abs(
            top ? box.bottom - origin.y : box.top - origin.y
          ),
        }
      })
    )
}

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test.describe(`pointer geometry with reduced motion ${reducedMotion}`, () => {
    test.use({ reducedMotion, viewport: { width: 1366, height: 768 } })

    test("anchors END during prediction reflow rather than crossing over its cell", async ({
      page,
    }) => {
      await page.goto("/lessons/word-break")
      const end = page.locator(
        '[data-testid^="pointer-stack-top-"] span[aria-label="end"]'
      )
      await expect(end).toBeVisible()
      await expect
        .poll(async () =>
          end.evaluate((node) => {
            const transform = new DOMMatrixReadOnly(
              getComputedStyle(node).transform
            )
            return (
              Math.abs(transform.a - 1) < 0.00001 &&
              Math.abs(transform.f + node.getBoundingClientRect().height) <
                0.0001 &&
              getComputedStyle(node).opacity === "1"
            )
          })
        )
        .toBe(true)
      // Capture the first painted frame, not just the final animation state.
      const predict = page.getByRole("button", { name: "Predict", exact: true })
      const before = await end.boundingBox()
      await predict.click()
      await expect(page.getByTestId("practice-coach")).toBeVisible()
      expect((await pointerGaps(page))[0].verticalError).toBeLessThan(2)
      const after = await end.boundingBox()
      expect(Math.abs(after!.y - before!.y)).toBeGreaterThan(10)
    })

    for (const lesson of ["word-break", "binary-search"]) {
      test(`settles top and bottom pointers outside cells in ${lesson}`, async ({
        page,
      }) => {
        await page.goto(`/lessons/${lesson}`)
        for (let i = 0; i < 5; i++) {
          await page
            .getByRole("button", { name: "Next frame", exact: true })
            .click()
        }
        await expect
          .poll(async () => {
            const gaps = await pointerGaps(page)
            return (
              gaps.some((gap) => gap.top) &&
              gaps.some((gap) => !gap.top) &&
              gaps.every((gap) => gap.verticalError < 1)
            )
          })
          .toBe(true)
      })
    }
  })
}

test("uses readable semantic text in light mode while preserving the dark code surface", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem("greenfield-theme", "light")
  )
  await page.goto("/lessons/binary-search")
  await expect(page.locator("html")).toHaveClass(/light/)
  await page.getByRole("button", { name: "Next frame", exact: true }).click()
  const codeToken = page
    .locator('[data-primitive-kind="code-trace"] [data-token-id]')
    .first()
  await expect(codeToken).toBeVisible()
  const pointer = page
    .locator('[data-testid^="pointer-stack-"] span[aria-label]')
    .first()
  await expect(pointer).toBeVisible()

  const contrast = async (target: typeof pointer, darkCode = false) =>
    target.evaluate((element, code) => {
      const canvas = document.createElement("canvas")
      canvas.width = canvas.height = 1
      const ctx = canvas.getContext("2d")!
      function luminance(css: string) {
        ctx.clearRect(0, 0, 1, 1)
        ctx.fillStyle = css
        ctx.fillRect(0, 0, 1, 1)
        const channels = [...ctx.getImageData(0, 0, 1, 1).data]
          .slice(0, 3)
          .map((value) => {
            const c = value / 255
            return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
          })
        return (
          channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722
        )
      }
      const text = luminance(
        getComputedStyle(
          code ? (element.firstElementChild ?? element) : element
        ).color
      )
      const background = luminance(
        getComputedStyle(code ? element.closest(".dark")! : document.body)
          .backgroundColor
      )
      return (
        (Math.max(text, background) + 0.05) /
        (Math.min(text, background) + 0.05)
      )
    }, darkCode)

  expect(await contrast(pointer)).toBeGreaterThan(4.5)
  expect(await contrast(codeToken, true)).toBeGreaterThan(4.5)
})
