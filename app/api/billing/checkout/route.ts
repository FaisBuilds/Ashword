import { NextResponse } from "next/server";
import { z } from "zod";
import { Polar } from "@polar-sh/sdk";
import { createClient } from "@/lib/supabase/server";

const checkoutSchema = z.object({
  productId: z.string().trim().min(1).max(200),
});

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = checkoutSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  const accessToken = process.env.POLAR_ACCESS_TOKEN;
  if (!accessToken) {
    return NextResponse.json(
      { error: "Payment provider is not configured" },
      { status: 500 }
    );
  }

  const { data: product } = await supabase
    .from("polar_products")
    .select("id")
    .eq("id", parsed.data.productId)
    .eq("active", true)
    .maybeSingle();

  if (!product) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }

  const origin = new URL(request.url).origin;
  const polar = new Polar({
    accessToken,
    server: process.env.POLAR_SERVER === "production" ? "production" : "sandbox",
  });

  try {
    const checkout = await polar.checkouts.create({
      products: [parsed.data.productId],
      externalCustomerId: user.id,
      customerEmail: user.email,
      successUrl: `${origin}/billing?success=1`,
      returnUrl: `${origin}/billing`,
      metadata: { userId: user.id },
    });

    return NextResponse.json({ url: checkout.url });
  } catch (error) {
    console.error("Polar checkout creation failed:", error);
    return NextResponse.json(
      { error: "Could not create checkout" },
      { status: 502 }
    );
  }
}
