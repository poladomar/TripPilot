import type { MetadataRoute } from "next";
import catalog from "@/lib/catalog.json";
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    "/",
    "/destinations",
    ...catalog.map((city) => "/destinations/" + city.id),
  ].map((path) => ({
    url: new URL(path, process.env.SITE_URL ?? "http://localhost:3000").href,
  }));
}
