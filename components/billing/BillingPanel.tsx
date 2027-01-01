"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

function formatPrice(amount?: number, currency?: string, interval?: string | null) {
  if (amount === undefined) return "Custom";
  const money = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: (currency ?? "usd").toUpperCase(),
  }).format(amount / 100); // Polar amounts are in cents
  return interval ? `${money} / ${interval}` : money;
}

export function BillingPanel({ justPaid }: { justPaid: boolean }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<{
    hasAccess: boolean;
    status: string | null;
    productName: string | null;
    currentPeriodEnd: string | null;
    cancelAtPeriodEnd: boolean;
  } | null>(null);
  const [products, setProducts] = useState<
    Array<{
      id: string;
      name: string;
      description: string | null;
      recurring_interval: string | null;
      prices: Array<{
        priceAmount?: number;
        priceCurrency?: string;
      }>;
    }>
  >([]);

  useEffect(() => {
    let cancelled = false;
    let refreshTimer: ReturnType<typeof setTimeout>;

    async function loadBilling() {
      try {
        const response = await fetch("/api/billing/status", {
          cache: "no-store",
        });
        if (!response.ok) {
          throw new Error("Could not load billing");
        }
        const data = await response.json();
        if (!cancelled) {
          setStatus({
            hasAccess: data.hasAccess,
            status: data.status,
            productName: data.productName,
            currentPeriodEnd: data.currentPeriodEnd,
            cancelAtPeriodEnd: data.cancelAtPeriodEnd,
          });
          setProducts(data.products);
          if (justPaid && !data.hasAccess) {
            refreshTimer = setTimeout(() => void loadBilling(), 3000);
          }
        }
      } catch {
        if (!cancelled) {
          setError("Could not load billing.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadBilling();
    return () => {
      cancelled = true;
      clearTimeout(refreshTimer);
    };
  }, [justPaid]);

  async function go(key: string, getUrl: () => Promise<{ url: string }>) {
    setBusy(key);
    setError(null);
    try {
      const { url } = await getUrl();
      window.location.assign(url);
    } catch {
      setError("Something went wrong. Please try again.");
      setBusy(null);
    }
  }

  const subscribe = (productId: string) =>
    go(productId, async () => {
      const response = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      return { url: data.url };
    });

  const manage = () =>
    go("portal", async () => {
      const response = await fetch("/api/billing/portal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      return { url: data.url };
    });

  if (loading) {
    return <p className="text-muted-foreground">Loading your billing…</p>;
  }
  if (!status) return null;

  return (
    <div className="space-y-6">
      {error && <p className="text-destructive text-sm">{error}</p>}

      {status.hasAccess ? (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <CardTitle>{status.productName ?? "Your plan"}</CardTitle>
              <Badge>{status.status}</Badge>
            </div>
            <CardDescription>
              {status.cancelAtPeriodEnd
                ? `Cancels on ${new Date(status.currentPeriodEnd!).toLocaleDateString()}. You keep access until then.`
                : status.currentPeriodEnd
                  ? `Renews on ${new Date(status.currentPeriodEnd).toLocaleDateString()}.`
                  : null}
            </CardDescription>
          </CardHeader>
          <CardFooter>
            <Button onClick={manage} disabled={busy === "portal"}>
              Manage subscription
            </Button>
          </CardFooter>
        </Card>
      ) : (
        <>
          {justPaid && (
            <p className="rounded-md border p-3 text-sm">
              Payment received. We&apos;re activating your plan, and this page
              will update on its own in a moment.
            </p>
          )}
          {status.status && (
            <p className="text-muted-foreground text-sm">
              Your last subscription status is &quot;{status.status}&quot;, so
              access is paused. Pick a plan to continue.
            </p>
          )}
          {products.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              No plans yet. Configure Polar, create a product, then run{" "}
              <code>pnpm polar:sync</code>.
            </p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {products.map((product) => {
                const price = product.prices[0];
                return (
                  <Card key={product.id}>
                    <CardHeader>
                      <CardTitle>{product.name}</CardTitle>
                      {product.description && (
                        <CardDescription>{product.description}</CardDescription>
                      )}
                    </CardHeader>
                    <CardContent>
                      <p className="text-2xl font-semibold">
                        {formatPrice(
                          price?.priceAmount,
                          price?.priceCurrency,
                          product.recurring_interval
                        )}
                      </p>
                    </CardContent>
                    <CardFooter>
                      <Button
                        className="w-full"
                        onClick={() => subscribe(product.id)}
                        disabled={busy !== null}
                      >
                        {busy === product.id ? "Redirecting…" : "Subscribe"}
                      </Button>
                    </CardFooter>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
