import { NextResponse } from "next/server";
import {
  validateEvent,
  WebhookVerificationError,
} from "@polar-sh/sdk/webhooks";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  const secret = process.env.POLAR_WEBHOOK_SECRET;
  if (!secret) {
    console.error("POLAR_WEBHOOK_SECRET is not configured");
    return NextResponse.json(
      { error: "Webhook not configured" },
      { status: 500 }
    );
  }

  const eventId = request.headers.get("webhook-id");
  if (!eventId) {
    return NextResponse.json({ error: "Missing webhook-id header" }, { status: 400 });
  }

  const rawBody = await request.text();
  let event: unknown;
  try {
    event = validateEvent(
      rawBody,
      Object.fromEntries(request.headers.entries()),
      secret
    );
  } catch (error) {
    if (error instanceof WebhookVerificationError) {
      return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
    }
    console.error("Polar webhook validation failed:", error);
    return NextResponse.json(
      { error: "Invalid webhook payload" },
      { status: 400 }
    );
  }

  if (!event || typeof event !== "object" || !("type" in event)) {
    return NextResponse.json(
      { error: "Invalid webhook payload" },
      { status: 400 }
    );
  }

  const supabase = createAdminClient();
  const { data: processed, error } = await supabase.rpc(
    "process_polar_webhook_event",
    {
      p_event_id: eventId,
      p_event_type: event.type,
      p_payload: JSON.parse(rawBody),
    }
  );

  if (error) {
    console.error("Polar webhook processing failed:", error);
    return NextResponse.json(
      { error: "Webhook processing failed" },
      { status: 500 }
    );
  }

  return NextResponse.json({
    received: true,
    duplicate: processed === false,
  });
}
