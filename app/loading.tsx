export default function Loading() {
  return (
    <div className="shell page stack" role="status">
      <span>Loading TripPilot…</span>
      <div className="skeleton" />
      <div className="skeleton" />
    </div>
  );
}
