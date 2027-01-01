import { test, expect, type Page } from "@playwright/test";

async function fillFiveWords(page: Page, words: string[]) {
  for (let i = 0; i < 5; i += 1) {
    await page.locator(`#ashword-word-${i + 1}`).fill(words[i]);
  }
}

async function holdBurnButton(page: Page, durationMs: number) {
  const button = page.getByTestId("burn-button");
  await expect(button).toBeVisible();
  const box = await button.boundingBox();
  if (!box) throw new Error("Burn button bounding box unavailable");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(durationMs);
  await page.mouse.up();
}

test.describe("Feature 3: Burn and expiry", () => {
  test("timer picker (1h/6h/24h), early release does nothing, 2s hold burns for everyone, guest cannot burn", async ({
    browser,
  }) => {
    const hostCtx = await browser.newContext();
    const guestCtx = await browser.newContext();
    const hostPage = await hostCtx.newPage();
    const guestPage = await guestCtx.newPage();

    try {
      // 1. Default timer is 6h; host picks 1h and creates room.
      await hostPage.goto("/");
      await expect(hostPage.getByTestId("ttl-6")).toHaveAttribute(
        "aria-pressed",
        "true"
      );
      await hostPage.getByTestId("ttl-1").click();
      await expect(hostPage.getByTestId("ttl-1")).toHaveAttribute(
        "aria-pressed",
        "true"
      );
      await hostPage.getByRole("button", { name: "New room" }).click();

      await expect(hostPage.getByTestId("room-words")).toBeVisible();
      await expect(hostPage.getByTestId("room-countdown")).toHaveText(
        /^00:5[89]:\d{2}$/
      );

      // Reload confirms 1h countdown persists from DB.
      await hostPage.reload();
      await expect(hostPage.getByTestId("room-countdown")).toHaveText(
        /^00:5[89]:\d{2}$/
      );

      const words = (
        (await hostPage.getByTestId("room-words").textContent()) ?? ""
      )
        .trim()
        .split(/\s+/);
      expect(words).toHaveLength(5);

      // 2. Guest joins and confirms guest has no Burn button and sees countdown.
      await guestPage.goto("/");
      await fillFiveWords(guestPage, words);
      await guestPage.getByRole("button", { name: "Knock" }).click();
      await expect(hostPage.getByTestId("let-in-button")).toBeVisible();
      await hostPage.getByTestId("let-in-button").click();

      await expect(guestPage.getByTestId("room-status")).toContainText(
        "2 in room"
      );
      await expect(guestPage.getByTestId("burn-button")).toHaveCount(0);
      await expect(guestPage.getByTestId("room-countdown")).toHaveText(
        /^00:5[89]:\d{2}$/
      );

      await hostPage.getByTestId("message-input").fill("still-alive-404");
      await hostPage.getByTestId("send-button").click();
      await expect(guestPage.getByTestId("message-list")).toContainText(
        "still-alive-404"
      );

      // 3. Releasing Burn early (~700ms < 2000ms) does nothing.
      await holdBurnButton(hostPage, 700);
      await hostPage.waitForTimeout(400);

      await expect(hostPage.getByTestId("room-status")).toContainText(
        "2 in room"
      );
      await expect(guestPage.getByTestId("room-status")).toContainText(
        "2 in room"
      );
      await expect(guestPage.getByTestId("message-list")).toContainText(
        "still-alive-404"
      );

      // 4. Holding Burn for full 2s ends the room for everyone and drops keys.
      await holdBurnButton(hostPage, 2200);

      await expect(hostPage.getByTestId("burned-heading")).toHaveText(
        "Nothing here."
      );
      await expect(guestPage.getByTestId("burned-heading")).toHaveText(
        "Nothing here."
      );

      const [hostStorage, guestStorage] = await Promise.all([
        hostPage.evaluate(() =>
          window.sessionStorage.getItem("ashword:session:v1")
        ),
        guestPage.evaluate(() =>
          window.sessionStorage.getItem("ashword:session:v1")
        ),
      ]);
      expect(hostStorage).toBeNull();
      expect(guestStorage).toBeNull();

      // 5. Old words no longer open the burned room.
      await guestPage.getByRole("button", { name: "Start over" }).click();
      await fillFiveWords(guestPage, words);
      await guestPage.getByRole("button", { name: "Knock" }).click();
      await expect(guestPage.getByTestId("home-error")).toHaveText(
        "Nothing here."
      );

      // 6. Verify 24h option works too (reusing the same host session).
      await hostPage.getByRole("button", { name: "Start over" }).click();
      await hostPage.getByTestId("ttl-24").click();
      await hostPage.getByRole("button", { name: "New room" }).click();
      await expect(hostPage.getByTestId("room-countdown")).toHaveText(
        /^23:5[89]:\d{2}$/
      );
      await holdBurnButton(hostPage, 2200);
      await expect(hostPage.getByTestId("burned-heading")).toHaveText(
        "Nothing here."
      );
    } finally {
      await hostCtx.close();
      await guestCtx.close();
    }
  });

  test("room expires and burns even when host is offline", async ({
    browser,
  }) => {
    test.setTimeout(95_000);
    const hostCtx = await browser.newContext();
    const guestCtx = await browser.newContext();
    const hostPage = await hostCtx.newPage();
    const guestPage = await guestCtx.newPage();

    try {
      // Intercept only the room insert request to give this test room a 10-second lifetime.
      await hostPage.route("**/rest/v1/rooms*", async (route) => {
        if (route.request().method() === "POST") {
          const raw = route.request().postData();
          if (raw) {
            const parsed = JSON.parse(raw) as Record<string, unknown>;
            parsed.expires_at = new Date(Date.now() + 10_000).toISOString();
            await route.continue({ postData: JSON.stringify(parsed) });
            return;
          }
        }
        await route.continue();
      });

      await hostPage.goto("/");
      await hostPage.getByRole("button", { name: "New room" }).click();
      await expect(hostPage.getByTestId("room-words")).toBeVisible();
      const words = (
        (await hostPage.getByTestId("room-words").textContent()) ?? ""
      )
        .trim()
        .split(/\s+/);
      expect(words).toHaveLength(5);

      await guestPage.goto("/");
      await fillFiveWords(guestPage, words);
      await guestPage.getByRole("button", { name: "Knock" }).click();
      await expect(hostPage.getByTestId("let-in-button")).toBeVisible();
      await hostPage.getByTestId("let-in-button").click();

      await expect(guestPage.getByTestId("room-status")).toContainText(
        "2 in room"
      );

      // Host goes completely offline before expiry.
      await hostCtx.close();

      // Room burns automatically when the timer ends even with host offline.
      await expect(guestPage.getByTestId("burned-heading")).toHaveText(
        "Nothing here.",
        { timeout: 18_000 }
      );

      const guestStorage = await guestPage.evaluate(() =>
        window.sessionStorage.getItem("ashword:session:v1")
      );
      expect(guestStorage).toBeNull();

      // Old words no longer open the expired room.
      await guestPage.getByRole("button", { name: "Start over" }).click();
      await fillFiveWords(guestPage, words);
      await guestPage.getByRole("button", { name: "Knock" }).click();
      await expect(guestPage.getByTestId("home-error")).toHaveText(
        "Nothing here."
      );
    } finally {
      await guestCtx.close();
    }
  });
});
