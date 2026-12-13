import Link from "next/link";
export default function NotFound() {
  return (
    <div className="shell page stack">
      <h1>Page unavailable</h1>
      <p>
        This page may have moved or you may need to sign in with a different
        account.
      </p>
      <Link className="text-link" href="/">
        Return home
      </Link>
    </div>
  );
}
