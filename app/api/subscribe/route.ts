// Place at: app/api/subscribe/route.ts
//
// Adds an email to a Resend Audience. Requires two env vars:
//   RESEND_API_KEY       — from resend.com/api-keys
//   RESEND_AUDIENCE_ID   — from resend.com/audiences (create one called
//                          e.g. "MindGate updates" first, copy its ID)
//
// No database needed — Resend stores the contact list for you.

import { NextResponse } from "next/server"
import { Resend } from "resend"

export async function POST(request: Request) {
  try {
    const { email } = await request.json()

    if (!email || typeof email !== "string" || !email.includes("@")) {
      return NextResponse.json({ error: "Invalid email" }, { status: 400 })
    }

    const apiKey = process.env.RESEND_API_KEY
    const audienceId = process.env.RESEND_AUDIENCE_ID
    if (!apiKey || !audienceId) {
      console.error("Subscribe: RESEND_API_KEY or RESEND_AUDIENCE_ID is not set")
      return NextResponse.json({ error: "Server misconfigured" }, { status: 500 })
    }

    // Created inside the handler so `next build` doesn't need the key.
    const resend = new Resend(apiKey)
    await resend.contacts.create({ email, audienceId })

    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error("Newsletter subscribe error:", err)
    return NextResponse.json(
      { error: "Something went wrong" },
      { status: 500 }
    )
  }
}