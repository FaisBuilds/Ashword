import Link from "next/link";
import { BillingPanel } from "@/components/billing/BillingPanel";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

// Protected by proxy.ts. Polar sends people back here with ?success=1 after paying.
export default async function BillingPage({
  searchParams,
}: {
  searchParams: Promise<{ success?: string }>;
}) {
  const { success } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  return (
    <main className="mx-auto max-w-3xl px-6 py-16">
      <div className="mb-8 flex items-center justify-between">
        <h1 className="text-3xl font-semibold tracking-tight">Billing</h1>
        <Link href="/dashboard" className="text-muted-foreground text-sm underline">
          Back to dashboard
        </Link>
      </div>
      <BillingPanel justPaid={success === "1"} />
    </main>
  );
}
