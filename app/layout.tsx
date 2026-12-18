import type { Metadata } from "next";
import Link from "next/link";
import { Compass } from "lucide-react";
import { Suspense } from "react";
import { HeaderPlaceholder, SiteHeader } from "@/components/site-header";
import "./globals.css";
import "leaflet/dist/leaflet.css";
const site = process.env.SITE_URL ?? "http://localhost:3000";
export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: {
    default: "TripPilot | Smart Travel Planner",
    template: "%s | TripPilot",
  },
  description:
    "Discover destinations and plan your itinerary, travel budget and packing checklist in one place.",
  openGraph: { siteName: "TripPilot", type: "website" },
  twitter: { card: "summary_large_image" },
};
export default function Layout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <a className="skip" href="#content">
          Skip to content
        </a>
        <Suspense fallback={<HeaderPlaceholder />}>
          <SiteHeader />
        </Suspense>
        <main id="content" tabIndex={-1}>
          {children}
        </main>
        <footer className="site-footer">
          <div className="shell footer-row">
            <Link className="brand" href="/">
              <Compass size={21} /> TripPilot
            </Link>
            <a className="text-link" href="https://www.geonames.org/">
              City data by GeoNames
            </a>
            <Link href="/destinations">Explore destinations</Link>
            <Link href="/photo-credits">Photo credits</Link>
          </div>
        </footer>
      </body>
    </html>
  );
}
