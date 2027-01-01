import type { Metadata, Viewport } from "next";
import { JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
});

const appName = process.env.NEXT_PUBLIC_APP_NAME ?? "Ashword";
const appDescription =
  process.env.NEXT_PUBLIC_APP_DESCRIPTION ??
  "Temporary, end-to-end encrypted rooms for up to 10 people. No signup. Say it. Burn it.";

function resolveSiteUrl(): URL {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (raw) {
    try {
      return new URL(raw);
    } catch {
      // Fallback to localhost if NEXT_PUBLIC_SITE_URL is malformed.
    }
  }
  return new URL("http://localhost:3000");
}

export const metadata: Metadata = {
  metadataBase: resolveSiteUrl(),
  applicationName: appName,
  title: `${appName} — Say it. Burn it.`,
  description: appDescription,
  openGraph: {
    type: "website",
    siteName: appName,
    title: `${appName} — Say it. Burn it.`,
    description: appDescription,
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: `${appName} — Say it. Burn it.`,
    description: appDescription,
  },
};

export const viewport: Viewport = {
  themeColor: "#0E0E0E",
  colorScheme: "dark",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className={`${jetbrainsMono.variable} font-mono antialiased`}>
        {children}
        <Toaster />
      </body>
    </html>
  );
}
