import { test, expect, type Page } from "@playwright/test";

interface CapturedTraffic {
  httpPayloads: string[];
  wsFrames: string[];
}

function attachTrafficCapture(page: Page): CapturedTraffic {
  const capture: CapturedTraffic = {
    httpPayloads: [],
    wsFrames: [],
  };

  page.on("request", (req) => {
    const url = req.url();
    if (url.includes("supabase.co")) {
      capture.httpPayloads.push(url);
      const postData = req.postData();
      if (postData) capture.httpPayloads.push(postData);
    }
  });

  page.on("response", async (res) => {
    const url = res.url();
    if (url.includes("supabase.co")) {
      try {
        const text = await res.text();
        if (text) capture.httpPayloads.push(text);
      } catch {
        // Ignore streaming/empty responses.
      }
    }
  });

  page.on("websocket", (ws) => {
    ws.on("framesent", (frame) => {
      capture.wsFrames.push(
        typeof frame.payload === "string"
          ? frame.payload
          : frame.payload.toString("utf8")
      );
    });
    ws.on("framereceived", (frame) => {
      capture.wsFrames.push(
        typeof frame.payload === "string"
          ? frame.payload
          : frame.payload.toString("utf8")
      );
    });
  });

  return capture;
}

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

test.describe("Feature 1: Walking skeleton", () => {
  test("wrong words show 'Nothing here.' and create nothing", async ({
    page,
  }) => {
    const roomCreates: string[] = [];
    page.on("request", (req) => {
      if (
        req.method() === "POST" &&
        req.url().includes("/rest/v1/rooms")
      ) {
        roomCreates.push(req.url());
      }
    });

    await page.goto("/");
    await fillFiveWords(page, [
      "abacus",
      "abbey",
      "ability",
      "abolish",
      "abrasive",
    ]);
    await page.getByRole("button", { name: "Knock" }).click();

    await expect(page.getByTestId("home-error")).toHaveText("Nothing here.");
    expect(roomCreates).toHaveLength(0);
  });

  test("two browsers create, knock, exchange encrypted text, reload, and burn with zero plaintext on wire", async ({
    browser,
  }) => {
    const hostContext = await browser.newContext();
    const guestContext = await browser.newContext();
    const hostPage = await hostContext.newPage();
    const guestPage = await guestContext.newPage();

    const hostTraffic = attachTrafficCapture(hostPage);
    const guestTraffic = attachTrafficCapture(guestPage);

    const secretA = "amber-fox-secret-991";
    const secretB = "cedar-owl-reply-442";
    const secretPostReload = "post-reload-ping-773";

    try {
      // 1. Host creates a room and receives 5 words.
      await hostPage.goto("/");
      await hostPage.getByRole("button", { name: "New room" }).click();

      const wordsLocator = hostPage.getByTestId("room-words");
      await expect(wordsLocator).toBeVisible();
      const rawWordsText = (await wordsLocator.textContent())?.trim() ?? "";
      const roomWords = rawWordsText.split(/\s+/);
      expect(roomWords).toHaveLength(5);

      await expect(hostPage.getByTestId("room-status")).toContainText("in room");

      const hostRoomKeyB64 = await hostPage.evaluate(() => {
        const raw = window.sessionStorage.getItem("ashword:session:v1");
        return raw ? (JSON.parse(raw).roomKeyB64 as string) : null;
      });
      expect(hostRoomKeyB64).toBeTruthy();

      // 2. Guest enters the 5 words and knocks.
      await guestPage.goto("/");
      await fillFiveWords(guestPage, roomWords);
      await guestPage.getByRole("button", { name: "Knock" }).click();
      await expect(guestPage.getByTestId("knocking-heading")).toHaveText(
        "Knocking…"
      );

      // 3. Host lets guest in.
      await expect(hostPage.getByTestId("let-in-button")).toBeVisible();
      await hostPage.getByTestId("let-in-button").click();

      // 4. Both browsers are connected in the room.
      await expect(guestPage.getByTestId("room-status")).toContainText(
        "2 in room"
      );
      await expect(hostPage.getByTestId("room-status")).toContainText(
        "2 in room"
      );

      // 5. Exchange encrypted messages both ways.
      await hostPage.getByTestId("message-input").fill(secretA);
      await hostPage.getByTestId("send-button").click();
      await expect(hostPage.getByTestId("message-list")).toContainText(secretA);
      await expect(guestPage.getByTestId("message-list")).toContainText(secretA);

      await guestPage.getByTestId("message-input").fill(secretB);
      await guestPage.getByTestId("send-button").click();
      await expect(guestPage.getByTestId("message-list")).toContainText(secretB);
      await expect(hostPage.getByTestId("message-list")).toContainText(secretB);

      // 6. Guest reloads: membership persists without knocking, messages disappear.
      await guestPage.reload();
      await expect(guestPage.getByTestId("room-status")).toContainText(
        "2 in room"
      );
      await expect(guestPage.getByTestId("message-list")).not.toContainText(
        secretA
      );
      await expect(guestPage.getByTestId("message-list")).not.toContainText(
        secretB
      );

      // Live chat continues after reload.
      await hostPage.getByTestId("message-input").fill(secretPostReload);
      await hostPage.getByTestId("send-button").click();
      await expect(guestPage.getByTestId("message-list")).toContainText(
        secretPostReload
      );

      // 7. Verify encrypted message frames were captured and zero plaintext, words, or raw room key appeared in any network traffic.
      const allWsFrames = [...hostTraffic.wsFrames, ...guestTraffic.wsFrames];
      const encryptedMsgFrames = allWsFrames.filter(
        (f) => f.includes('"iv":') && f.includes('"ct":')
      );
      expect(encryptedMsgFrames.length).toBeGreaterThanOrEqual(3);

      const allWireData = [
        ...hostTraffic.httpPayloads,
        ...guestTraffic.httpPayloads,
        ...allWsFrames,
      ].join("\n");

      expect(allWireData).not.toContain(secretA);
      expect(allWireData).not.toContain(secretB);
      expect(allWireData).not.toContain(secretPostReload);
      expect(allWireData).not.toContain(rawWordsText);
      for (const word of roomWords) {
        if (word.length >= 4) {
          expect(allWireData).not.toContain(word);
        }
      }
      if (hostRoomKeyB64) {
        expect(allWireData).not.toContain(hostRoomKeyB64);
      }

      // 8. Host holds Burn for 2s; both screens wipe to "Nothing here." and sessionStorage clears.
      await holdToBurn(hostPage);
      await expect(hostPage.getByTestId("burned-heading")).toHaveText(
        "Nothing here."
      );
      await expect(guestPage.getByTestId("burned-heading")).toHaveText(
        "Nothing here."
      );

      const [hostStorageAfter, guestStorageAfter] = await Promise.all([
        hostPage.evaluate(() =>
          window.sessionStorage.getItem("ashword:session:v1")
        ),
        guestPage.evaluate(() =>
          window.sessionStorage.getItem("ashword:session:v1")
        ),
      ]);
      expect(hostStorageAfter).toBeNull();
      expect(guestStorageAfter).toBeNull();

      // 9. Old words no longer open the burned room.
      await guestPage.getByRole("button", { name: "Start over" }).click();
      await fillFiveWords(guestPage, roomWords);
      await guestPage.getByRole("button", { name: "Knock" }).click();
      await expect(guestPage.getByTestId("home-error")).toHaveText(
        "Nothing here."
      );
    } finally {
      await hostContext.close();
      await guestContext.close();
    }
  });
});
