import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: subscription, error: subscriptionError } = await supabase
    .from("polar_subscriptions")
    .select(
      "status,current_period_end,cancel_at_period_end,polar_product_id,polar_products(name)"
    )
    .eq("user_id", user.id)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (subscriptionError) {
    console.error("Billing status query failed:", subscriptionError);
    return NextResponse.json(
      { error: "Could not load billing status" },
      { status: 500 }
    );
  }

  const { data: products, error: productsError } = await supabase
    .from("polar_products")
    .select("id,name,description,recurring_interval,prices")
    .eq("active", true)
    .order("name");

  if (productsError) {
    console.error("Billing products query failed:", productsError);
    return NextResponse.json(
      { error: "Could not load plans" },
      { status: 500 }
    );
  }

  const hasAccess =
    subscription?.status === "active" || subscription?.status === "trialing";
  const product = subscription?.polar_products as
    | { name?: string }
    | Array<{ name?: string }>
    | null;
  const productName = Array.isArray(product)
    ? product[0]?.name
    : product?.name;

  return NextResponse.json({
    hasAccess,
    status: subscription?.status ?? null,
    productName: productName ?? null,
    currentPeriodEnd: subscription?.current_period_end ?? null,
    cancelAtPeriodEnd: subscription?.cancel_at_period_end ?? false,
    products: products ?? [],
  });
}
