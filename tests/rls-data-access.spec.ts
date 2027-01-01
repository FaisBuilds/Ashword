import { test, expect } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import fs from "node:fs";
import path from "node:path";

function loadEnvLocal(): { url: string; key: string } {
  const envPath = path.join(process.cwd(), ".env.local");
  const vars: Record<string, string> = {};
  if (fs.existsSync(envPath)) {
    for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
      const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (m) {
        vars[m[1]] = m[2].trim().replace(/^["']|["']$/g, "");
      }
    }
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? vars.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    vars.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    throw new Error("Missing Supabase env vars for RLS tests");
  }
  return { url, key };
}

async function createAnonUserClient(): Promise<{
  client: SupabaseClient;
  userId: string;
}> {
  const { url, key } = loadEnvLocal();
  const client = createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
  const { data, error } = await client.auth.signInAnonymously();
  if (error || !data.user || !data.session) {
    throw new Error(`Anonymous sign-in failed: ${error?.message ?? "no user"}`);
  }
  await client.realtime.setAuth(data.session.access_token);
  return { client, userId: data.user.id };
}

function subscribeWithTimeout(
  client: SupabaseClient,
  topic: string,
  timeoutMs = 6000
): Promise<{ status: string; channel: ReturnType<SupabaseClient["channel"]> }> {
  return new Promise((resolve) => {
    let settled = false;
    const channel = client.channel(topic, {
      config: { private: true, broadcast: { self: false, ack: true } },
    });

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve({ status: "TIMEOUT", channel });
      }
    }, timeoutMs);

    channel.subscribe((status) => {
      if (
        !settled &&
        (status === "SUBSCRIBED" ||
          status === "CHANNEL_ERROR" ||
          status === "TIMED_OUT" ||
          status === "CLOSED")
      ) {
        settled = true;
        clearTimeout(timer);
        resolve({ status, channel });
      }
    });
  });
}

test.describe("Data access & RLS isolation", () => {
  test("User A data cannot be read or modified by User B, and knocking/rejected users cannot access private room channel", async () => {
    const host = await createAnonUserClient();
    const guest = await createAnonUserClient();
    const outsider = await createAnonUserClient();

    const roomId = `rls-test-${crypto.randomUUID().replace(/-/g, "")}`;
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();

    try {
      // Host creates room and admitted membership.
      const { error: createRoomErr } = await host.client.from("rooms").insert({
        id: roomId,
        host_id: host.userId,
        expires_at: expiresAt,
      });
      expect(createRoomErr).toBeNull();

      const { error: hostMemberErr } = await host.client.from("members").insert({
        room_id: roomId,
        user_id: host.userId,
        status: "admitted",
        public_key: "host-pub-key",
        proof: "host-proof",
      });
      expect(hostMemberErr).toBeNull();

      // Outsider cannot read, update, or delete Host's room.
      const { data: outsiderRooms } = await outsider.client
        .from("rooms")
        .select("*")
        .eq("id", roomId);
      expect(outsiderRooms).toEqual([]);

      const { data: outsiderUpdated } = await outsider.client
        .from("rooms")
        .update({ locked: true })
        .eq("id", roomId)
        .select();
      expect(outsiderUpdated).toEqual([]);

      const { data: outsiderDeleted } = await outsider.client
        .from("rooms")
        .delete()
        .eq("id", roomId)
        .select();
      expect(outsiderDeleted).toEqual([]);

      // Outsider cannot self-admit directly via API.
      const { error: selfAdmitErr } = await outsider.client
        .from("members")
        .insert({
          room_id: roomId,
          user_id: outsider.userId,
          status: "admitted",
          public_key: "evil-pub",
          proof: "evil-proof",
        });
      expect(selfAdmitErr).not.toBeNull();

      // Guest knocks on room.
      const { error: knockErr } = await guest.client.from("members").insert({
        room_id: roomId,
        user_id: guest.userId,
        status: "knocking",
        public_key: "guest-pub-key",
        proof: "guest-proof",
      });
      expect(knockErr).toBeNull();

      // Knocking guest cannot read rooms or host's member row.
      const { data: guestRooms } = await guest.client
        .from("rooms")
        .select("*")
        .eq("id", roomId);
      expect(guestRooms).toEqual([]);

      const { data: guestMembers } = await guest.client
        .from("members")
        .select("user_id,status")
        .eq("room_id", roomId);
      expect(guestMembers).toEqual([
        { user_id: guest.userId, status: "knocking" },
      ]);

      // Knocking guest cannot self-promote to admitted via UPDATE.
      const { data: selfPromoted } = await guest.client
        .from("members")
        .update({ status: "admitted", encrypted_room_key: "forged" })
        .eq("room_id", roomId)
        .eq("user_id", guest.userId)
        .select();
      expect(selfPromoted).toEqual([]);

      // Knocking guest cannot burn Host's room.
      const { data: guestBurned } = await guest.client
        .from("rooms")
        .delete()
        .eq("id", roomId)
        .select();
      expect(guestBurned).toEqual([]);

      // Host CAN subscribe to private room channel.
      const hostSub = await subscribeWithTimeout(
        host.client,
        `room:${roomId}`
      );
      expect(hostSub.status).toBe("SUBSCRIBED");

      // Knocking guest CANNOT subscribe to private room channel.
      const knockingSub = await subscribeWithTimeout(
        guest.client,
        `room:${roomId}`
      );
      expect(knockingSub.status).not.toBe("SUBSCRIBED");
      await guest.client.removeChannel(knockingSub.channel);

      // Host rejects Guest; rejected guest still CANNOT subscribe to private room channel.
      const { error: rejectErr } = await host.client
        .from("members")
        .delete()
        .eq("room_id", roomId)
        .eq("user_id", guest.userId);
      expect(rejectErr).toBeNull();

      const rejectedSub = await subscribeWithTimeout(
        guest.client,
        `room:${roomId}`
      );
      expect(rejectedSub.status).not.toBe("SUBSCRIBED");
      await guest.client.removeChannel(rejectedSub.channel);

      // Feature 2 API enforcement: Lock blocks knocks, non-hosts can't toggle lock/open_door, and 11th person is blocked.
      const { error: lockErr } = await host.client
        .from("rooms")
        .update({ locked: true })
        .eq("id", roomId);
      expect(lockErr).toBeNull();

      const { error: lockedKnockErr } = await outsider.client
        .from("members")
        .insert({
          room_id: roomId,
          user_id: outsider.userId,
          status: "knocking",
          public_key: "locked-out-pub",
          proof: "locked-out-proof",
        });
      expect(lockedKnockErr).not.toBeNull();
      expect(lockedKnockErr?.message).toContain("room_locked");

      const lockedOutSub = await subscribeWithTimeout(
        outsider.client,
        `room:${roomId}`
      );
      expect(lockedOutSub.status).not.toBe("SUBSCRIBED");
      await outsider.client.removeChannel(lockedOutSub.channel);

      // Unlock and fill room up to 10 admitted members (host + guest + outsider + 7 more),
      // plus 1 extra user (11th) who knocks concurrently before slot 10 is filled.
      const { error: unlockErr } = await host.client
        .from("rooms")
        .update({ locked: false })
        .eq("id", roomId);
      expect(unlockErr).toBeNull();

      const extraUsers = await Promise.all(
        Array.from({ length: 8 }, () => createAnonUserClient())
      );

      try {
        // Admit guest, outsider, and first 6 extraUsers (total = 9 admitted).
        const firstEightGuests = [guest, outsider, ...extraUsers.slice(0, 6)];
        for (const u of firstEightGuests) {
          const { error: kErr } = await u.client.from("members").insert({
            room_id: roomId,
            user_id: u.userId,
            status: "knocking",
            public_key: `pub-${u.userId}`,
            proof: `proof-${u.userId}`,
          });
          expect(kErr).toBeNull();

          const { error: aErr } = await host.client
            .from("members")
            .update({
              status: "admitted",
              encrypted_room_key: `wrapped-${u.userId}`,
            })
            .eq("room_id", roomId)
            .eq("user_id", u.userId)
            .eq("status", "knocking");
          expect(aErr).toBeNull();
        }

        // Non-host admitted member cannot toggle locked or open_door via API.
        const { data: nonHostToggle } = await guest.client
          .from("rooms")
          .update({ locked: true, open_door: true })
          .eq("id", roomId)
          .select();
        expect(nonHostToggle).toEqual([]);

        // Non-host admitted member cannot burn (DELETE) the room via API.
        const { data: admittedGuestBurn } = await guest.client
          .from("rooms")
          .delete()
          .eq("id", roomId)
          .select();
        expect(admittedGuestBurn).toEqual([]);

        // Both user #10 and user #11 knock while room has 9 admitted members.
        const user10 = extraUsers[6];
        const user11 = extraUsers[7];
        for (const u of [user10, user11]) {
          const { error: kErr } = await u.client.from("members").insert({
            room_id: roomId,
            user_id: u.userId,
            status: "knocking",
            public_key: `pub-${u.userId}`,
            proof: `proof-${u.userId}`,
          });
          expect(kErr).toBeNull();
        }

        // Non-host admitted member (guest) CAN admit user #10 (bringing room to 10/10).
        const { error: admit10Err } = await guest.client
          .from("members")
          .update({
            status: "admitted",
            encrypted_room_key: `wrapped-${user10.userId}`,
          })
          .eq("room_id", roomId)
          .eq("user_id", user10.userId)
          .eq("status", "knocking");
        expect(admit10Err).toBeNull();

        // Attempting to admit the 11th user (already knocking) fails in DB with room_full.
        const { error: admit11Err } = await host.client
          .from("members")
          .update({
            status: "admitted",
            encrypted_room_key: `wrapped-${user11.userId}`,
          })
          .eq("room_id", roomId)
          .eq("user_id", user11.userId)
          .eq("status", "knocking");
        expect(admit11Err).not.toBeNull();
        expect(admit11Err?.message).toContain("room_full");

        // 11th user still cannot subscribe to private room channel.
        const eleventhSub = await subscribeWithTimeout(
          user11.client,
          `room:${roomId}`
        );
        expect(eleventhSub.status).not.toBe("SUBSCRIBED");
        await user11.client.removeChannel(eleventhSub.channel);

        // If 11th user withdraws knock and tries to insert a new knock at 10/10, INSERT fails with room_full.
        await user11.client
          .from("members")
          .delete()
          .eq("room_id", roomId)
          .eq("user_id", user11.userId);

        const { error: knock11FullErr } = await user11.client
          .from("members")
          .insert({
            room_id: roomId,
            user_id: user11.userId,
            status: "knocking",
            public_key: `pub-${user11.userId}`,
            proof: `proof-${user11.userId}`,
          });
        expect(knock11FullErr).not.toBeNull();
        expect(knock11FullErr?.message).toContain("room_full");
      } finally {
        await Promise.all(extraUsers.map((u) => u.client.realtime.disconnect()));
      }

      await host.client.removeChannel(hostSub.channel);
    } finally {
      await host.client.from("rooms").delete().eq("id", roomId);
      await host.client.realtime.disconnect();
      await guest.client.realtime.disconnect();
      await outsider.client.realtime.disconnect();
    }
  });
});
