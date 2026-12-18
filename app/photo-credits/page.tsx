import credits from "@/lib/destination-credits.json";
import catalog from "@/lib/catalog.json";
export const metadata = {
  title: "Photo credits",
  description: "TripPilot destination photography credits and licenses.",
  alternates: { canonical: "/photo-credits" },
};
export default function Page() {
  return (
    <div className="shell page stack">
      <h1>Photo credits</h1>
      <p>Photographs may be cropped to fit a card or cover.</p>
      <ul>
        {Object.entries(credits).map(([id, credit]) => (
          <li className="list-row" key={id}>
            <span>{catalog.find((city) => city.id === id)?.name} · {credit.artist}</span>
            <div className="row">
              <a className="text-link" href={credit.source}>Original file</a>
              <a className="text-link" href={credit.licenseUrl}>{credit.license}</a>
            </div>
          </li>
        ))}
      </ul>
      <p>
        The Lisbon cover and activity photographs are licensed through Unsplash.{" "}
        <a className="text-link" href="https://unsplash.com/license">
          Unsplash license
        </a>
      </p>
    </div>
  );
}
