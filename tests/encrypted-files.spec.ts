import { test, expect, type Page } from "@playwright/test";
import crypto from "node:crypto";
import fs from "node:fs";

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

async function dropBufferAsFile(
  page: Page,
  fileName: string,
  mimeType: string,
  buffer: Buffer
) {
  const b64 = buffer.toString("base64");
  const dataTransfer = await page.evaluateHandle(
    ({ name, type, encoded }) => {
      const binary = atob(encoded);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.charCodeAt(i);
      }
      const file = new File([bytes], name, { type });
      const dt = new DataTransfer();
      dt.items.add(file);
      return dt;
    },
    { name: fileName, type: mimeType, encoded: b64 }
  );

  await page.getByTestId("room-dropzone").dispatchEvent("drop", {
    dataTransfer,
  });
}

test.describe("Feature 4: Encrypted files", () => {
  test("oversized file (> 2 MB) shows error and sends nothing, while valid multi-chunk drag-and-drop file matches original byte-for-byte with zero plaintext on wire", async ({
    browser,
  }) => {
    const hostCtx = await browser.newContext({ acceptDownloads: true });
    const guestCtx = await browser.newContext({ acceptDownloads: true });
    const hostPage = await hostCtx.newPage();
    const guestPage = await guestCtx.newPage();

    const hostWsSent: string[] = [];
    hostPage.on("websocket", (ws) => {
      ws.on("framesent", (frame) => {
        hostWsSent.push(
          typeof frame.payload === "string"
            ? frame.payload
            : frame.payload.toString("utf8")
        );
      });
    });

    try {
      // 1. Host creates room and admits Guest.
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

      await expect(hostPage.getByTestId("room-status")).toContainText(
        "2 in room"
      );
      await expect(guestPage.getByTestId("room-status")).toContainText(
        "2 in room"
      );

      // 2. Oversized file (2 MB + 1 byte) via file picker shows error and sends 0 file frames.
      const frameCountBeforeOversized = hostWsSent.length;
      const oversizedBuf = Buffer.alloc(2 * 1024 * 1024 + 1, 0x41);
      await hostPage.getByTestId("file-input").setInputFiles({
        name: "too-big.bin",
        mimeType: "application/octet-stream",
        buffer: oversizedBuf,
      });

      await expect(hostPage.getByTestId("file-error")).toContainText("2 MB");
      await hostPage.waitForTimeout(500);

      const newFramesAfterOversized = hostWsSent.slice(
        frameCountBeforeOversized
      );
      expect(
        newFramesAfterOversized.filter(
          (f) => f.includes("file_meta") || f.includes("file_chunk")
        )
      ).toHaveLength(0);
      await expect(guestPage.getByTestId("file-message")).toHaveCount(0);

      // 3. Valid multi-chunk binary file (180 KB = 3 encrypted 64 KB chunks) sent via drag-and-drop.
      const fileName = "secret-blueprint-771.bin";
      const canary = Buffer.from("file-body-canary-88412", "utf8");
      const originalBytes = Buffer.alloc(180 * 1024);
      for (let i = 0; i < originalBytes.length; i += 1) {
        originalBytes[i] = (i * 31 + 17) & 0xff;
      }
      canary.copy(originalBytes, 1024);
      const originalSha256 = crypto
        .createHash("sha256")
        .update(originalBytes)
        .digest("hex");

      const framesBeforeValid = hostWsSent.length;
      await dropBufferAsFile(
        hostPage,
        fileName,
        "application/octet-stream",
        originalBytes
      );

      // Error clears and both sides receive/render the file card.
      await expect(hostPage.getByTestId("file-error")).toHaveCount(0);
      await expect(guestPage.getByTestId("file-message")).toBeVisible();
      await expect(guestPage.getByTestId("file-name")).toHaveText(fileName);
      await expect(guestPage.getByTestId("file-download")).toBeVisible();

      // 4. Download on Guest and verify exact byte-for-byte & SHA-256 match.
      const [download] = await Promise.all([
        guestPage.waitForEvent("download"),
        guestPage.getByTestId("file-download").click(),
      ]);
      expect(download.suggestedFilename()).toBe(fileName);

      const downloadedPath = await download.path();
      if (!downloadedPath) {
        throw new Error("Playwright download path missing");
      }
      const receivedBytes = fs.readFileSync(downloadedPath);
      expect(receivedBytes.length).toBe(originalBytes.length);
      expect(
        crypto.createHash("sha256").update(receivedBytes).digest("hex")
      ).toBe(originalSha256);
      expect(Buffer.compare(receivedBytes, originalBytes)).toBe(0);

      // 5. Verify encrypted chunk frames were transmitted and zero plaintext filename/content appeared on wire.
      const validFileFrames = hostWsSent.slice(framesBeforeValid);
      const encryptedFrames = validFileFrames.filter(
        (f) => f.includes('"iv":') && f.includes('"ct":')
      );
      // 1 encrypted metadata frame + 3 encrypted chunk frames.
      expect(encryptedFrames.length).toBeGreaterThanOrEqual(4);

      const allWire = validFileFrames.join("\n");
      expect(allWire).not.toContain(fileName);
      expect(allWire).not.toContain("file-body-canary-88412");

      // 6. Burn room cleanly so no rows remain.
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
