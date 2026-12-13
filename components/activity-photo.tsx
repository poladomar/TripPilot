import Image from "next/image";

const photoTitles = {
  museum: ["Visit a museum"],
  street: [
    "Walk through the city center",
    "Explore the historic center",
    "Take a neighborhood photo walk",
    "Explore a different neighborhood",
    "Visit a public square",
  ],
  market: [
    "Explore a local market",
    "Explore a local food market",
    "Browse independent shops",
  ],
  park: [
    "Explore a public park",
    "Find a local park",
    "Find a marked nature trail",
  ],
  coast: ["Spend time on the waterfront"],
  dinner: [
    "Have an early dinner near your stay",
    "Explore local dinner options",
  ],
  evening: ["Take a free evening walk", "Explore an evening neighborhood"],
};

const photos = new Map(
  Object.entries(photoTitles).flatMap(([name, titles]) =>
    titles.map((title) => [title, `/photos/activities/${name}.webp`] as const),
  ),
);

export function ActivityPhoto({
  title,
  compact = false,
}: {
  title: string;
  compact?: boolean;
}) {
  const src = photos.get(title);
  if (!src) return null;

  return (
    <span className="activity-photo">
      <Image
        src={src}
        alt=""
        fill
        sizes={compact ? "64px" : "(max-width: 560px) 90px, 144px"}
      />
    </span>
  );
}
