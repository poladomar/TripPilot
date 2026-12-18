export type Point = { latitude: number; longitude: number };
export type Stop = {
  id: string;
  title: string;
  latitude: number | null;
  longitude: number | null;
  locked?: boolean;
  fixedTime?: boolean;
};
export const routeModes = ["Walking", "Cycling", "Driving"] as const;
export type RouteMode = (typeof routeModes)[number];
const kmPerHour = { Walking: 4.5, Cycling: 14, Driving: 30 } satisfies Record<
  RouteMode,
  number
>;

export function hasPoint<
  T extends { latitude: number | null; longitude: number | null },
>(place: T): place is T & Point {
  return place.latitude != null && place.longitude != null;
}

export function distanceKm(a: Point, b: Point) {
  const radians = (degrees: number) => (degrees * Math.PI) / 180;
  const lat = radians(b.latitude - a.latitude);
  const lon = radians(b.longitude - a.longitude);
  const h =
    Math.sin(lat / 2) ** 2 +
    Math.cos(radians(a.latitude)) *
      Math.cos(radians(b.latitude)) *
      Math.sin(lon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, h)));
}

export function routeEstimate(stops: Point[], mode: RouteMode) {
  const legs = stops.slice(1).map((point, index) => {
    const km = distanceKm(stops[index], point);
    return { km, minutes: (km / kmPerHour[mode]) * 60 };
  });
  return {
    legs,
    km: legs.reduce((total, leg) => total + leg.km, 0),
    minutes: legs.reduce((total, leg) => total + leg.minutes, 0),
  };
}

export function routeMode(transport: string): RouteMode {
  if (transport === "Cycling") return "Cycling";
  if (["Car rental", "Taxi", "Driving"].includes(transport)) return "Driving";
  return "Walking";
}

function improve<T extends Point>(points: T[], before?: Point, after?: Point) {
  const path = [
    ...(before ? [before] : []),
    ...points,
    ...(after ? [after] : []),
  ];
  const length = (values: Point[]) => routeEstimate(values, "Walking").km;
  const remaining = [...points];
  const nearest = before ? [] : remaining.splice(0, 1);
  while (remaining.length) {
    const last = nearest.at(-1) ?? before!;
    const next = remaining.reduce(
      (best, point, index) =>
        distanceKm(last, point) < distanceKm(last, remaining[best])
          ? index
          : best,
      0,
    );
    nearest.push(...remaining.splice(next, 1));
  }
  const withAnchors = (values: T[]) => [
    ...(before ? [before] : []),
    ...values,
    ...(after ? [after] : []),
  ];
  let best = nearest;
  let score = length(withAnchors(best));
  // Bound local improvement so long manually entered days stay responsive.
  for (let pass = 0; pass < 3 && best.length <= 60; pass++) {
    let updated = false;
    for (let i = 0; i < best.length - 1; i++) {
      for (let j = i + 1; j < best.length; j++) {
        const proposal = [
          ...best.slice(0, i),
          ...best.slice(i, j + 1).reverse(),
          ...best.slice(j + 1),
        ];
        const nextScore = length(withAnchors(proposal));
        if (nextScore + 0.00001 < score) {
          best = proposal;
          score = nextScore;
          updated = true;
        }
      }
    }
    if (!updated) break;
  }
  return score + 0.00001 < length(path) ? best : points;
}

export function optimizeStops<T extends Stop>(stops: T[], mode: RouteMode) {
  const fixed = (stop: T) => stop.locked || stop.fixedTime || !hasPoint(stop);
  const order = [...stops];
  for (let start = 0; start < stops.length;) {
    if (fixed(stops[start])) {
      start++;
      continue;
    }
    let end = start + 1;
    while (end < stops.length && !fixed(stops[end])) end++;
    const left = stops[start - 1],
      right = stops[end];
    order.splice(
      start,
      end - start,
      ...improve(
        stops.slice(start, end).filter(hasPoint),
        left && hasPoint(left) ? left : undefined,
        right && hasPoint(right) ? right : undefined,
      ),
    );
    start = end;
  }
  const current = routeEstimate(stops.filter(hasPoint), mode);
  const optimized = routeEstimate(order.filter(hasPoint), mode);
  return optimized.km > current.km
    ? { order: stops, current, optimized: current }
    : { order, current, optimized };
}
