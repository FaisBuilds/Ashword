import { Polar } from "@polar-sh/sdk";
import { createClient } from "@supabase/supabase-js";

const accessToken = process.env.POLAR_ACCESS_TOKEN;
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!accessToken || !supabaseUrl || !serviceRoleKey) {
  throw new Error(
    "Set POLAR_ACCESS_TOKEN, NEXT_PUBLIC_SUPABASE_URL, and SUPABASE_SERVICE_ROLE_KEY before syncing products."
  );
}

const polar = new Polar({
  accessToken,
  server: process.env.POLAR_SERVER === "production" ? "production" : "sandbox",
});
const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const products = [];
for await (const page of await polar.products.list({ limit: 100 })) {
  products.push(...page.result.items);
}

if (products.length === 0) {
  console.log("No Polar products found.");
  process.exit(0);
}

const rows = products.map((product) => ({
  id: product.id,
  name: product.name,
  description: product.description,
  active: !product.isArchived,
  recurring_interval: product.recurringInterval,
  metadata: product.metadata,
  prices: product.prices,
  created_at: product.createdAt.toISOString(),
  updated_at: product.modifiedAt?.toISOString() ?? product.createdAt.toISOString(),
}));

const { error } = await supabase.from("polar_products").upsert(rows);
if (error) {
  throw new Error(`Could not sync Polar products: ${error.message}`);
}

console.log(`Synced ${rows.length} Polar product${rows.length === 1 ? "" : "s"}.`);
