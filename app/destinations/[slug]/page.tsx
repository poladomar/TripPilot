import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import catalog from "@/lib/catalog.json";
import { favorite } from "@/lib/actions";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { AttractionList, WeatherPanel } from "@/components/travel-data";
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
      images: [item.image],
    },
  };
}
export default async function Page({ params }: Props) {
  const { slug } = await params;
  const city = catalog.find((city) => city.id === slug);
  if (!city) notFound();
  const user = await currentUser();
  const saved = user
    ? await db.favoriteDestination.findUnique({
        where: {
          userId_destinationId: { userId: user.id, destinationId: slug },
        },
      })
    : null;
  const url =
    "/trips/new?" +
    new URLSearchParams({
      destination: city.name + ", " + city.country,
      latitude: String(city.latitude),
      longitude: String(city.longitude),
    });
  const json = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "TouristDestination",
    name: city.name,
    description: city.description,
    image: new URL(city.image, process.env.SITE_URL ?? "http://localhost:3000")
      .href,
    geo: {
      "@type": "GeoCoordinates",
      latitude: city.latitude,
      longitude: city.longitude,
    },
  }).replace(/</g, "\\u003c");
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
        <Image src={city.image} fill sizes="100vw" alt="" priority />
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
            {user ? (
              <form action={favorite.bind(null, slug)}>
                <button className="button outline">
                  {saved ? "Remove from saved" : "Save destination"}
                </button>
              </form>
            ) : (
              <Link className="button outline" href="/login">
                Log in to save
              </Link>
            )}
          </div>
        </div>
      </div>
      <div className="two">
        <WeatherPanel latitude={city.latitude} longitude={city.longitude} />
        <AttractionList latitude={city.latitude} longitude={city.longitude} />
      </div>
    </div>
  );
}
