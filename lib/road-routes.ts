import { z } from "zod";
import { cached } from "./services";
import type { Point, RouteMode } from "./routing";

const schema = z.object({
  code: z.literal("Ok"),
  routes: z
    .array(
      z.object({
        distance: z.number().nonnegative(),
        duration: z.number().nonnegative(),
        geometry: z.object({
          coordinates: z
            .array(
              z.tuple([
                z.number().min(-180).max(180),
                z.number().min(-90).max(90),
              ]),
            )
            .min(2)
            .max(30000),
        }),
        legs: z
          .array(
            z.object({
              distance: z.number().nonnegative(),
              duration: z.number().nonnegative(),
            }),
          )
          .max(30),
      }),
    )
    .min(1),
});

export type RoadRoute = {
  path: [number, number][];
  km: number;
  minutes: number;
  legs: { km: number; minutes: number }[];
};

export async function roadRoute(
  points: Point[],
  mode: RouteMode,
): Promise<RoadRoute | null> {
  const configured = {
    Walking: process.env.OSRM_WALKING_URL,
    Cycling: process.env.OSRM_CYCLING_URL,
    Driving: process.env.OSRM_DRIVING_URL,
  }[mode];
  if (!configured || points.length < 2 || points.length > 25) return null;
  const base = URL.parse(configured);
  if (
    !base ||
    !["http:", "https:"].includes(base.protocol) ||
    base.username ||
    base.password ||
    base.search ||
    base.hash
  )
    return null;
  const coords = points
    .map(
      (point) => point.longitude.toFixed(5) + "," + point.latitude.toFixed(5),
    )
    .join(";");
  const url = new URL(
    base.pathname.replace(/\/$/, "") + "/route/v1/driving/" + coords,
    base.origin,
  );
  url.search = new URLSearchParams({
    alternatives: "false",
    steps: "false",
    overview: "simplified",
    geometries: "geojson",
  }).toString();
  try {
    const data = await cached(
      `route:${mode}:${base.origin}:${base.pathname}:${coords}`,
      url,
      schema,
      { ttl: 3_600_000 },
    );
    const route = data.routes[0];
    if (route.legs.length !== points.length - 1) return null;
    return {
      path: route.geometry.coordinates.map(([lon, lat]) => [lat, lon]),
      km: route.distance / 1000,
      minutes: route.duration / 60,
      legs: route.legs.map((leg) => ({
        km: leg.distance / 1000,
        minutes: leg.duration / 60,
      })),
    };
  } catch {
    return null;
  }
}
