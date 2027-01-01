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

test.describe("Feature 2: Knock, lock and group", () => {
  test("any admitted member can approve newcomers in a 3-person encrypted group", async ({
    browser,
  }) => {
    const hostCtx = await browser.newContext();
    const memberBCtx = await browser.newContext();
    const guestCCtx = await browser.newContext();

    const hostPage = await hostCtx.newPage();
    const memberBPage = await memberBCtx.newPage();
    const guestCPage = await guestCCtx.newPage();

    const wireFrames: string[] = [];
    for (const p of [hostPage, memberBPage, guestCPage]) {
      p.on("websocket", (ws) => {
        ws.on("framesent", (f) => {
          wireFrames.push(
            typeof f.payload === "string"
              ? f.payload
              : f.payload.toString("utf8")
          );
        });
      });
    }

    try {
      // Host creates room.
      await hostPage.goto("/");
      await hostPage.getByRole("button", { name: "New room" }).click();
      await expect(hostPage.getByTestId("room-words")).toBeVisible();
      const words = (
        (await hostPage.getByTestId("room-words").textContent()) ?? ""
      )
        .trim()
        .split(/\s+/);
      expect(words).toHaveLength(5);

      // Member B knocks and Host admits Member B.
      await memberBPage.goto("/");
      await fillFiveWords(memberBPage, words);
      await memberBPage.getByRole("button", { name: "Knock" }).click();
      await expect(memberBPage.getByTestId("knocking-heading")).toHaveText(
        "Knocking…"
      );

      await expect(hostPage.getByTestId("let-in-button")).toBeVisible();
      await hostPage.getByTestId("let-in-button").click();
      await expect(memberBPage.getByTestId("room-status")).toContainText(
        "2 in room"
      );

      // Non-host Member B does not see host-only toggles or Burn.
      await expect(memberBPage.getByTestId("lock-toggle")).toHaveCount(0);
      await expect(memberBPage.getByTestId("open-door-toggle")).toHaveCount(0);
      await expect(memberBPage.getByTestId("burn-button")).toHaveCount(0);

      // Guest C knocks; non-host Member B taps "Let in".
      await guestCPage.goto("/");
      await fillFiveWords(guestCPage, words);
      await guestCPage.getByRole("button", { name: "Knock" }).click();
      await expect(guestCPage.getByTestId("knocking-heading")).toHaveText(
        "Knocking…"
      );

      await expect(memberBPage.getByTestId("let-in-button")).toBeVisible();
      await memberBPage.getByTestId("let-in-button").click();

      // All 3 browsers are in the room.
      await expect(guestCPage.getByTestId("room-status")).toContainText(
        "3 in room"
      );
      await expect(memberBPage.getByTestId("room-status")).toContainText(
        "3 in room"
      );
      await expect(hostPage.getByTestId("room-status")).toContainText(
        "3 in room"
      );

      // Group messaging with encrypted nickname.
      await memberBPage.getByTestId("nickname-input").fill("bravo-99");
      await memberBPage.getByTestId("message-input").fill("group-ping-301");
      await memberBPage.getByTestId("send-button").click();

      await expect(hostPage.getByTestId("message-list")).toContainText(
        "group-ping-301"
      );
      await expect(hostPage.getByTestId("message-list")).toContainText(
        "bravo-99"
      );
      await expect(guestCPage.getByTestId("message-list")).toContainText(
        "group-ping-301"
      );
      await expect(guestCPage.getByTestId("message-list")).toContainText(
        "bravo-99"
      );

      await guestCPage.getByTestId("message-input").fill("charlie-ack-302");
      await guestCPage.getByTestId("send-button").click();
      await expect(hostPage.getByTestId("message-list")).toContainText(
        "charlie-ack-302"
      );
      await expect(memberBPage.getByTestId("message-list")).toContainText(
        "charlie-ack-302"
      );

      // Nicknames and message text must never appear in plaintext on wire.
      const allWire = wireFrames.join("\n");
      expect(allWire).not.toContain("bravo-99");
      expect(allWire).not.toContain("group-ping-301");
      expect(allWire).not.toContain("charlie-ack-302");

      // Clean up by holding Burn for 2s.
      await holdToBurn(hostPage);
      await expect(hostPage.getByTestId("burned-heading")).toHaveText(
        "Nothing here."
      );
      await expect(memberBPage.getByTestId("burned-heading")).toHaveText(
        "Nothing here."
      );
      await expect(guestCPage.getByTestId("burned-heading")).toHaveText(
        "Nothing here."
      );
    } finally {
      await hostCtx.close();
      await memberBCtx.close();
      await guestCCtx.close();
    }
  });

  test("host toggles Let everyone in and Lock (persisted across reload), and rejected or locked-out guests cannot enter", async ({
    browser,
  }) => {
    const hostCtx = await browser.newContext();
    const guestBCtx = await browser.newContext();
    const guestCCtx = await browser.newContext();

    const hostPage = await hostCtx.newPage();
    const guestBPage = await guestBCtx.newPage();
    const guestCPage = await guestCCtx.newPage();

    try {
      // Host creates room.
      await hostPage.goto("/");
      await hostPage.getByRole("button", { name: "New room" }).click();
      await expect(hostPage.getByTestId("room-words")).toBeVisible();
      const words = (
        (await hostPage.getByTestId("room-words").textContent()) ?? ""
      )
        .trim()
        .split(/\s+/);
      expect(words).toHaveLength(5);

      // Host switches ON "Let everyone in" and reloads to verify DB persistence.
      await hostPage.getByTestId("open-door-toggle").click();
      await expect(hostPage.getByTestId("open-door-toggle")).toHaveAttribute(
        "aria-checked",
        "true"
      );

      await hostPage.reload();
      await expect(hostPage.getByTestId("open-door-toggle")).toHaveAttribute(
        "aria-checked",
        "true"
      );

      // Guest B knocks and gets admitted automatically without anyone clicking "Let in".
      await guestBPage.goto("/");
      await fillFiveWords(guestBPage, words);
      await guestBPage.getByRole("button", { name: "Knock" }).click();
      await expect(guestBPage.getByTestId("room-status")).toContainText(
        "2 in room"
      );
      await expect(
        guestBPage.getByTestId("room-open-door-badge")
      ).toBeVisible();

      // Host switches ON Lock (automatically turns off Let everyone in) and reloads.
      await hostPage.getByTestId("lock-toggle").click();
      await expect(hostPage.getByTestId("lock-toggle")).toHaveAttribute(
        "aria-checked",
        "true"
      );
      await expect(hostPage.getByTestId("open-door-toggle")).toHaveAttribute(
        "aria-checked",
        "false"
      );

      await hostPage.reload();
      await expect(hostPage.getByTestId("lock-toggle")).toHaveAttribute(
        "aria-checked",
        "true"
      );
      await expect(guestBPage.getByTestId("room-locked-badge")).toBeVisible();

      // Locked-out Guest C cannot knock or enter.
      await guestCPage.goto("/");
      await fillFiveWords(guestCPage, words);
      await guestCPage.getByRole("button", { name: "Knock" }).click();
      await expect(guestCPage.getByTestId("home-error")).toHaveText(
        "Room is locked."
      );

      // Host unlocks room (manual knock mode); Guest C knocks, Host rejects.
      await hostPage.getByTestId("lock-toggle").click();
      await expect(hostPage.getByTestId("lock-toggle")).toHaveAttribute(
        "aria-checked",
        "false"
      );

      await guestCPage.getByRole("button", { name: "Knock" }).click();
      await expect(guestCPage.getByTestId("knocking-heading")).toHaveText(
        "Knocking…"
      );

      await expect(hostPage.getByTestId("reject-button")).toBeVisible();
      await hostPage.getByTestId("reject-button").click();

      // Rejected Guest C is immediately shown "Nothing here." and never enters.
      await expect(guestCPage.getByTestId("burned-heading")).toHaveText(
        "Nothing here."
      );
      await expect(hostPage.getByTestId("room-status")).toContainText(
        "2 in room"
      );

      // Clean up by holding Burn for 2s.
      await holdToBurn(hostPage);
      await expect(hostPage.getByTestId("burned-heading")).toHaveText(
        "Nothing here."
      );
      await expect(guestBPage.getByTestId("burned-heading")).toHaveText(
        "Nothing here."
      );
    } finally {
      await hostCtx.close();
      await guestBCtx.close();
      await guestCCtx.close();
    }
  });
});
