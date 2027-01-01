import { test, expect, type Page } from "@playwright/test";

async function assertNoHorizontalOverflow(page: Page) {
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(scrollWidth).toBeLessThanOrEqual(innerWidth);
}

test.describe("Feature 5: UI polish", () => {
  test("unknown word is marked before submitting, autocomplete works, and full flow works keyboard-only", async ({
    browser,
  }) => {
    const hostCtx = await browser.newContext();
    const guestCtx = await browser.newContext();
    const hostPage = await hostCtx.newPage();
    const guestPage = await guestCtx.newPage();

    try {
      // 1. Unknown word is marked BEFORE submitting (zero submit clicks).
      await guestPage.goto("/");
      const firstInput = guestPage.locator("#ashword-word-1");
      await firstInput.focus();
      await guestPage.keyboard.type("zzzzunknown");

      await expect(firstInput).toHaveAttribute("aria-invalid", "true");
      await expect(guestPage.getByTestId("unknown-word-0")).toHaveText(
        "Unknown word"
      );
      await expect(guestPage.getByTestId("unknown-word-notice")).toBeVisible();

      // Clear unknown word and verify autocomplete dropdown opens on valid prefix.
      await firstInput.fill("");
      await firstInput.focus();
      await guestPage.keyboard.type("abac");
      await expect(guestPage.getByTestId("word-suggestions-0")).toBeVisible();
      await expect(guestPage.getByTestId("word-option-abacus")).toBeVisible();
      await guestPage.keyboard.press("Enter");
      await expect(firstInput).toHaveValue("abacus");
      await expect(firstInput).not.toHaveAttribute("aria-invalid", "true");

      // 2. Host creates room using keyboard only.
      await hostPage.goto("/");
      const newRoomBtn = hostPage.getByRole("button", { name: "New room" });
      await newRoomBtn.focus();
      await hostPage.keyboard.press("Enter");

      await expect(hostPage.getByTestId("room-words")).toBeVisible();
      const words = (
        (await hostPage.getByTestId("room-words").textContent()) ?? ""
      )
        .trim()
        .split(/\s+/);
      expect(words).toHaveLength(5);

      // Verify knock sound toggle works via keyboard.
      const soundToggle = hostPage.getByTestId("sound-toggle");
      await expect(soundToggle).toHaveAttribute("aria-pressed", "true");
      await soundToggle.focus();
      await hostPage.keyboard.press("Space");
      await expect(soundToggle).toHaveAttribute("aria-pressed", "false");
      await hostPage.keyboard.press("Space");
      await expect(soundToggle).toHaveAttribute("aria-pressed", "true");

      // 3. Guest enters all 5 words and knocks using keyboard only (prefix autocomplete on first word).
      await firstInput.fill("");
      await firstInput.focus();
      for (let i = 0; i < 5; i += 1) {
        const input = guestPage.locator(`#ashword-word-${i + 1}`);
        await input.focus();
        await guestPage.keyboard.type(words[i]);
        if (i < 4) {
          await guestPage.keyboard.press("Tab");
        }
      }
      const knockBtn = guestPage.getByRole("button", { name: "Knock" });
      await knockBtn.focus();
      await guestPage.keyboard.press("Enter");
      await expect(guestPage.getByTestId("knocking-heading")).toHaveText(
        "Knocking…"
      );

      // 4. Host admits guest via keyboard only.
      const letInBtn = hostPage.getByTestId("let-in-button");
      await expect(letInBtn).toBeVisible();
      await letInBtn.focus();
      await hostPage.keyboard.press("Enter");

      await expect(guestPage.getByTestId("room-status")).toContainText(
        "2 in room"
      );

      // 5. Guest sends encrypted message using keyboard only.
      const msgInput = guestPage.getByTestId("message-input");
      await msgInput.focus();
      await guestPage.keyboard.type("keyboard-only-551");
      await guestPage.keyboard.press("Enter");

      await expect(hostPage.getByTestId("message-list")).toContainText(
        "keyboard-only-551"
      );

      // 6. Host holds Space on Burn button for 2s via keyboard only.
      const burnBtn = hostPage.getByTestId("burn-button");
      await burnBtn.focus();
      await hostPage.keyboard.down("Space");
      await hostPage.waitForTimeout(2200);
      await hostPage.keyboard.up("Space");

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

  test("full flow works cleanly on a phone viewport (390x844) with no horizontal overflow", async ({
    browser,
  }) => {
    const mobileOptions = {
      viewport: { width: 390, height: 844 },
      hasTouch: true,
    };
    const hostCtx = await browser.newContext(mobileOptions);
    const guestCtx = await browser.newContext(mobileOptions);
    const hostPage = await hostCtx.newPage();
    const guestPage = await guestCtx.newPage();

    try {
      await hostPage.goto("/");
      await assertNoHorizontalOverflow(hostPage);

      await hostPage.getByRole("button", { name: "New room" }).click();
      await expect(hostPage.getByTestId("room-words")).toBeVisible();
      await assertNoHorizontalOverflow(hostPage);

      const words = (
        (await hostPage.getByTestId("room-words").textContent()) ?? ""
      )
        .trim()
        .split(/\s+/);
      expect(words).toHaveLength(5);

      await guestPage.goto("/");
      await assertNoHorizontalOverflow(guestPage);

      // Test selecting word 1 from autocomplete dropdown on mobile.
      const prefix = words[0].slice(0, Math.max(2, words[0].length - 1));
      await guestPage.locator("#ashword-word-1").click();
      await guestPage.locator("#ashword-word-1").fill(prefix);
      const exactOption = guestPage.getByTestId(`word-option-${words[0]}`);
      if (await exactOption.isVisible()) {
        await exactOption.click();
      } else {
        await guestPage.locator("#ashword-word-1").fill(words[0]);
      }

      for (let i = 1; i < 5; i += 1) {
        await guestPage.locator(`#ashword-word-${i + 1}`).fill(words[i]);
      }

      await guestPage.getByRole("button", { name: "Knock" }).click();
      await expect(guestPage.getByTestId("knocking-heading")).toHaveText(
        "Knocking…"
      );
      await assertNoHorizontalOverflow(guestPage);

      await expect(hostPage.getByTestId("let-in-button")).toBeVisible();
      await hostPage.getByTestId("let-in-button").click();

      await expect(guestPage.getByTestId("room-status")).toContainText(
        "2 in room"
      );
      await assertNoHorizontalOverflow(guestPage);

      await guestPage.getByTestId("message-input").fill("mobile-note-662");
      await guestPage.getByTestId("send-button").click();
      await expect(hostPage.getByTestId("message-list")).toContainText(
        "mobile-note-662"
      );

      // Hold Burn for 2s on phone viewport.
      const burnBtn = hostPage.getByTestId("burn-button");
      const box = await burnBtn.boundingBox();
      if (!box) throw new Error("Missing burn button box on mobile");
      await hostPage.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await hostPage.mouse.down();
      await hostPage.waitForTimeout(2200);
      await hostPage.mouse.up();

      await expect(hostPage.getByTestId("burned-heading")).toHaveText(
        "Nothing here."
      );
      await expect(guestPage.getByTestId("burned-heading")).toHaveText(
        "Nothing here."
      );
      await assertNoHorizontalOverflow(hostPage);
      await assertNoHorizontalOverflow(guestPage);
    } finally {
      await hostCtx.close();
      await guestCtx.close();
    }
  });
});
