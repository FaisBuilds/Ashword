import { test, expect, type Page } from "@playwright/test";

async function fillFiveWords(page: Page, words: string[]) {
  for (let i = 0; i < 5; i += 1) {
    await page.locator(`#ashword-word-${i + 1}`).fill(words[i]);
  }
}

async function holdToBurn(page: Page) {
  const button = page.getByTestId("burn-button");
  await expect(button).toBeVisible();
  const box = await button.boundingBox();
  if (!box) throw new Error("Burn button bounding box unavailable");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(2200);
  await page.mouse.up();
}

test.describe("Key resend fallback", () => {
  test("admitted member recovers room key via ECDH resend if sessionStorage is cleared", async ({
    browser,
  }) => {
    const hostCtx = await browser.newContext();
    const guestCtx = await browser.newContext();
    const hostPage = await hostCtx.newPage();
    const guestPage = await guestCtx.newPage();

    const wireFrames: string[] = [];
    hostPage.on("websocket", (ws) => {
      ws.on("framesent", (frame) => {
        wireFrames.push(
          typeof frame.payload === "string"
            ? frame.payload
            : frame.payload.toString("utf8")
        );
      });
    });

    try {
      await hostPage.goto("/");
      await hostPage.getByRole("button", { name: "New room" }).click();
      await expect(hostPage.getByTestId("room-words")).toBeVisible();
      const words = (
        (await hostPage.getByTestId("room-words").textContent()) ?? ""
      )
        .trim()
        .split(/\s+/);

      const rawRoomKey = await hostPage.evaluate(() => {
        const raw = window.sessionStorage.getItem("ashword:session:v1");
        return raw ? (JSON.parse(raw).roomKeyB64 as string) : null;
      });
      expect(rawRoomKey).toBeTruthy();

      await guestPage.goto("/");
      await fillFiveWords(guestPage, words);
      await guestPage.getByRole("button", { name: "Knock" }).click();
      await expect(hostPage.getByTestId("let-in-button")).toBeVisible();
      await hostPage.getByTestId("let-in-button").click();
      await expect(guestPage.getByTestId("room-status")).toContainText(
        "2 in room"
      );

      // Wipe guest's sessionStorage (simulating lost tab key while anonymous session persists) and reload.
      await guestPage.evaluate(() => window.sessionStorage.clear());
      await guestPage.reload();

      // Guest recovers back into the room automatically via ECDH key resend from Host without re-knocking.
      await expect(guestPage.getByTestId("room-status")).toContainText(
        "2 in room"
      );

      // Live encrypted chat works with the resent key.
      await hostPage.getByTestId("message-input").fill("after-key-resend-808");
      await hostPage.getByTestId("send-button").click();
      await expect(guestPage.getByTestId("message-list")).toContainText(
        "after-key-resend-808"
      );

      // Raw room key must never appear in plaintext on the wire during resend.
      const allWire = wireFrames.join("\n");
      if (rawRoomKey) {
        expect(allWire).not.toContain(rawRoomKey);
      }

      await holdToBurn(hostPage);
      await expect(hostPage.getByTestId("burned-heading")).toHaveText(
        "Nothing here."
      );
      await expect(guestPage.getByTestId("burned-heading")).toHaveText(
        "Nothing here."
      );
    } finally {
      await hostCtx.close();
      await guestCtx.close();
    }
  });
});
