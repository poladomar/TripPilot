import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Suspense } from "react";
import catalog from "@/lib/catalog.json";
import { favorite } from "@/lib/actions";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { WeatherPanel } from "@/components/travel-data";
import { DestinationMap } from "@/components/destination-map";
import { destinationDetails } from "@/lib/catalog-details";
import credits from "@/lib/destination-credits.json";
type Props = { params: Promise<{ slug: string }> };
export function generateStaticParams() {
  return catalog.map((city) => ({ slug: city.id }));
}
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const item = catalog.find((city) => city.id === slug);
  if (!item)
    return { title: "Destination unavailable", robots: { index: false } };
  const url = "/destinations/" + item.id;
  return {
    title: item.name + ", " + item.country,
    description: item.description,
    alternates: { canonical: url },
    openGraph: {
      title: item.name + ", " + item.country,
      description: item.description,
      url,
      images: item.image ? [item.image] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title: item.name,
      description: item.description,
      images: item.image ? [item.image] : undefined,
    },
  };
}
async function FavoriteControl({ slug }: { slug: string }) {
  const user = await currentUser();
  const saved = user
    ? await db.favoriteDestination.findUnique({
        where: {
          userId_destinationId: { userId: user.id, destinationId: slug },
        },
      })
    : null;
  return user ? (
    <form action={favorite.bind(null, slug)}>
      <button className="button outline">
        {saved ? "Remove from saved" : "Save destination"}
      </button>
    </form>
  ) : (
    <Link className="button outline" href="/login">
      Log in to save
    </Link>
  );
}
export default async function Page({ params }: Props) {
  const { slug } = await params;
  const city = catalog.find((city) => city.id === slug);
  if (!city) notFound();
  const details = destinationDetails[slug];
  const credit = credits[slug as keyof typeof credits];
  const url =
    "/trips/new?" +
    new URLSearchParams({
      destination: city.name + ", " + city.country,
      latitude: String(city.latitude),
      longitude: String(city.longitude),
    });
  const site = process.env.SITE_URL ?? "http://localhost:3000";
  const json = JSON.stringify([
    {
      "@context": "https://schema.org",
      "@type": "TouristDestination",
      name: city.name,
      description: city.description,
      image: city.image ? new URL(city.image, site).href : undefined,
      geo: {
        "@type": "GeoCoordinates",
        latitude: city.latitude,
        longitude: city.longitude,
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "Home",
          item: new URL("/", site).href,
        },
        {
          "@type": "ListItem",
          position: 2,
          name: "Explore destinations",
          item: new URL("/destinations", site).href,
        },
        {
          "@type": "ListItem",
          position: 3,
          name: city.name,
          item: new URL(`/destinations/${slug}`, site).href,
        },
      ],
    },
  ]).replace(/</g, "\\u003c");
  return (
    <div className="shell page stack">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: json }}
      />
      <Link href="/destinations" className="text-link">
        ← Explore destinations
      </Link>
      <div className="hero">
        {city.image && (
          <Image
            src={city.image}
            fill
            sizes="100vw"
            alt={`Cityscape of ${city.name}, ${city.country}`}
            priority
          />
        )}
        <div className="hero-content">
          <span className="kicker">{city.region}</span>
          <h1>
            {city.name}, {city.country}
          </h1>
          <p>{city.description}</p>
          <div className="row">
            <Link className="button primary" href={url}>
              Plan a trip
            </Link>
            <Suspense
              fallback={<span aria-busy="true">Loading save option…</span>}
            >
              <FavoriteControl slug={slug} />
            </Suspense>
          </div>
        </div>
      </div>
      {credit && (
        <p className="photo-credit">
          Photo by {credit.artist} ·{" "}
          <a className="text-link" href={credit.source}>
            {credit.license}
          </a>
        </p>
      )}
      {details && (
        <section className="panel stack tight">
          <h2>Destination details</h2>
          <dl className="grid">
            <div>
              <dt>Local currency</dt>
              <dd>{details.currency}</dd>
            </div>
            <div>
              <dt>Time zone</dt>
              <dd>{details.timeZone}</dd>
            </div>
            <div>
              <dt>Destination type</dt>
              <dd>{details.type}</dd>
            </div>
            <div>
              <dt>Interests</dt>
              <dd>{details.interests.join(", ")}</dd>
            </div>
            {details.season && (
              <div>
                <dt>Featured season</dt>
                <dd>
                  <a className="text-link" href={details.seasonSource}>
                    {details.season} cherry blossom travel
                  </a>
                </dd>
              </div>
            )}
          </dl>
          <a
            className="text-link"
            href={`https://en.wikipedia.org/wiki/${encodeURIComponent(city.name.replaceAll(" ", "_"))}`}
          >
            Read about {city.name}
          </a>
        </section>
      )}
      <div className="two">
        <WeatherPanel latitude={city.latitude} longitude={city.longitude} />
        <DestinationMap latitude={city.latitude} longitude={city.longitude} />
      </div>
    </div>
  );
}
