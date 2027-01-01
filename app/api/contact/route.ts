import { Resend } from "resend";
import { NextResponse } from "next/server";
import { z } from "zod";

const schema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(200),
  message: z.string().trim().min(1).max(5000),
});

// Very small per-IP limiter: 5 messages per 10 minutes.
// NOTE: this lives in server memory, so on serverless hosts (Vercel) each
// instance has its own counter. It stops casual spam, not a determined
// attacker. For real protection use something shared (e.g. Upstash Redis).
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 5;
const hits = new Map<string, number[]>();

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) {
    hits.set(ip, recent);
    return true;
  }
  recent.push(now);
  hits.set(ip, recent);
  return false;
}

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
  if (rateLimited(ip)) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }
  const { name, email, message } = parsed.data;

  const apiKey = process.env.RESEND_API_KEY;
  const to = process.env.NOTIFY_EMAIL;
  if (!apiKey || !to) {
    console.error("Contact form: RESEND_API_KEY or NOTIFY_EMAIL is not set");
    return NextResponse.json({ error: "Server misconfigured" }, { status: 500 });
  }

  // Create the client inside the handler so `next build` doesn't need the key.
  const resend = new Resend(apiKey);
  const { error } = await resend.emails.send({
    // Use your verified domain in production. onboarding@resend.dev only
    // delivers to the email address you signed up to Resend with.
    from: process.env.CONTACT_FROM_EMAIL ?? "onboarding@resend.dev",
    to,
    replyTo: email,
    subject: `New message from ${name}`,
    text: `From: ${name} (${email})\n\n${message}`,
  });

  if (error) {
    console.error("Contact form send failed:", error);
    return NextResponse.json({ error: "Could not send message" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
