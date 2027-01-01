import { NextResponse } from "next/server";
import { Polar } from "@polar-sh/sdk";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const accessToken = process.env.POLAR_ACCESS_TOKEN;
  if (!accessToken) {
    return NextResponse.json(
      { error: "Payment provider is not configured" },
      { status: 500 }
    );
  }

  const polar = new Polar({
    accessToken,
    server: process.env.POLAR_SERVER === "production" ? "production" : "sandbox",
  });

  try {
    const origin = new URL(request.url).origin;
    const session = await polar.customerSessions.create({
      externalCustomerId: user.id,
      returnUrl: `${origin}/billing`,
    });

    return NextResponse.json({ url: session.customerPortalUrl });
  } catch (error) {
    console.error("Polar customer session creation failed:", error);
    return NextResponse.json(
      { error: "Could not open customer portal" },
      { status: 502 }
    );
  }
}
