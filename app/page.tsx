import Image from "next/image";
import Link from "next/link";
import { Search } from "lucide-react";
import catalog from "@/lib/catalog.json";
import { DestinationCard } from "@/components/destination-card";
import { PublicCitySearch } from "@/components/city-autocomplete";
export const metadata = {
  alternates: { canonical: "/" },
  openGraph: {
    title: "TripPilot | Smart Travel Planner",
    description: "Plan your itinerary, spending and packing in one place.",
    url: "/",
  },
};
export default function Home() {
  return (
    <div className="shell">
      <section className="hero home-hero">
        <Image
          src={catalog[0].image}
          alt=""
          fill
          sizes="(max-width: 560px) calc(100vw - 28px), (max-width: 1248px) calc(100vw - 48px), 1200px"
          loading="eager"
          fetchPriority="high"
        />
        <div className="hero-content">
          <h1>Where are you going next?</h1>
          <form className="hero-search" action="/destinations">
            <PublicCitySearch hero />
            <button className="button primary" type="submit">
              <Search size={17} aria-hidden="true" /> Search
            </button>
          </form>
        </div>
      </section>
      <section className="section">
        <div className="section-head">
          <h2>Popular destinations</h2>
          <Link className="text-link" href="/destinations">
            View all destinations
          </Link>
        </div>
        <div className="grid">
          {catalog.slice(0, 3).map((item) => (
            <DestinationCard key={item.id} item={item} />
          ))}
        </div>
      </section>
      <div className="section two home-details">
        <section className="stack">
          <h2>Plan your trip</h2>
          <p>
            Choose a destination and dates to start an itinerary. Save places,
            track expenses and share the plan from your trip page.
          </p>
          <nav className="row" aria-label="Browse by travel style">
            {["Cultural", "Adventure", "Relaxation"].map((style) => (
              <Link className="text-link" key={style} href={`/destinations?style=${style}`}>
                {style}
              </Link>
            ))}
          </nav>
          <div>
            <Link className="button outline" href="/trips/new">
              Start planning
            </Link>
          </div>
        </section>
        <section>
          <h2>Frequently asked questions</h2>
          <details>
            <summary>Is TripPilot free?</summary>
            <p>Yes, TripPilot is free to use.</p>
          </details>
          <details>
            <summary>How far ahead can I see weather?</summary>
            <p>
              You can see up to 16 days ahead. Check back closer to your trip for later dates.
            </p>
          </details>
        </section>
      </div>
    </div>
  );
}
