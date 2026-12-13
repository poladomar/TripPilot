import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, CalendarRange, Map, Wallet, Search } from "lucide-react";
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
const steps = [
  {
    icon: Map,
    title: "Pick a destination",
    copy: "Browse curated cities or search for a place you already have in mind.",
  },
  {
    icon: CalendarRange,
    title: "Build your itinerary",
    copy: "Choose your dates and interests, then tailor the suggested day-by-day plan.",
  },
  {
    icon: Wallet,
    title: "Get ready to go",
    copy: "Set a budget, track what you spend and check off your travel essentials.",
  },
];
export default function Home() {
  return (
    <div className="shell">
      <section className="hero">
        <Image src={catalog[0].image} alt="" fill sizes="100vw" priority />
        <div className="hero-content">
          <span className="kicker">Smart travel planner</span>
          <h1>Plan a trip that feels like yours.</h1>
          <p>
            Discover somewhere new, build your itinerary and keep dates,
            expenses and packing in one place.
          </p>
          <form className="hero-search" action="/destinations">
            <PublicCitySearch hero />
            <button className="button primary" type="submit">
              <Search size={17} /> Search
            </button>
          </form>
        </div>
      </section>
      <section className="section">
        <div className="section-head">
          <div>
            <h2>Popular destinations</h2>
            <p>A curated collection of cities to start exploring.</p>
          </div>
          <Link className="text-link row" href="/destinations">
            Explore all <ArrowUpRight size={17} />
          </Link>
        </div>
        <div className="grid">
          {catalog.slice(0, 3).map((item) => (
            <DestinationCard key={item.id} item={item} />
          ))}
        </div>
      </section>
      <section className="section">
        <div className="section-head">
          <h2>Featured travel experiences</h2>
        </div>
        <div className="grid">
          {[
            [
              "Cultural escapes",
              "Museum visits and walks through historic neighborhoods.",
              "Cultural",
            ],
            [
              "Outdoor adventures",
              "Build a trip around nature and time on the trail.",
              "Adventure",
            ],
            [
              "Slow weekends",
              "Leave space for coffee stops and waterfront walks.",
              "Relaxation",
            ],
          ].map(([title, copy, style]) => (
            <Link
              className="panel stack tight"
              key={title}
              href={"/destinations?style=" + style}
            >
              <h3>{title}</h3>
              <p>{copy}</p>
              <span className="text-link">Browse destinations →</span>
            </Link>
          ))}
        </div>
      </section>
      <section className="section">
        <div className="section-head">
          <h2>How TripPilot works</h2>
        </div>
        <div className="grid">
          {steps.map(({ icon: Icon, title, copy }) => (
            <article className="panel stack tight" key={title}>
              <Icon size={24} />
              <h3>{title}</h3>
              <p>{copy}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="section two">
        <div className="panel stack">
          <h2>Everything for the trip</h2>
          <p>
            Find attractions on an interactive map, check the forecast, track
            planned and actual spending, and see what’s left to pack.
          </p>
          <div className="row">
            <Link className="button primary" href="/register">
              Create an account
            </Link>
            <Link className="button outline" href="/login">
              Log in
            </Link>
          </div>
        </div>
        <div className="panel">
          <h2>Frequently asked questions</h2>
          <details>
            <summary>Can I use TripPilot without a subscription?</summary>
            <p>
              Yes. The coursework application uses free services and the planner
              works without an API key.
            </p>
          </details>
          <details>
            <summary>Can I change my itinerary?</summary>
            <p>
              Yes. You can edit, add, move, reorder and complete activities.
            </p>
          </details>
          <details>
            <summary>How far ahead can I see weather?</summary>
            <p>
              Open-Meteo provides up to 16 days of forecast data. Later dates
              appear when they enter the supported window.
            </p>
          </details>
        </div>
      </section>
    </div>
  );
}
