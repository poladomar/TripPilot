import Link from "next/link";
import { Compass, Plus } from "lucide-react";
import { currentUser } from "@/lib/auth";
import { AccountMenu } from "./account-menu";
import { Theme } from "./theme";

export async function SiteHeader() {
  const user = await currentUser();
  return (
    <header className="site-header">
      <nav className="shell nav" aria-label="Main navigation">
        <Link className="brand" href="/" aria-label="TripPilot home">
          <span className="brand-icon">
            <Compass size={21} aria-hidden="true" />
          </span>{" "}
          TripPilot
        </Link>
        <div className="nav-links">
          <Link href="/destinations">
            {user ? "Explore" : "Explore destinations"}
          </Link>
          {user && (
            <>
              <Link href="/dashboard">My trips</Link>
              <Link href="/dashboard#saved">Saved destinations</Link>
            </>
          )}
        </div>
        <div className="nav-actions">
          <Theme />
          {user ? (
            <>
              <Link
                className="button primary small nav-create"
                href="/trips/new"
              >
                <Plus size={17} aria-hidden="true" /> Create trip
              </Link>
              <AccountMenu name={user.name} />
            </>
          ) : (
            <>
              <Link className="login-link" href="/login">
                Log in
              </Link>
              <Link className="button primary small" href="/register">
                Get started
              </Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}

export function HeaderPlaceholder() {
  return (
    <header className="site-header" aria-busy="true">
      <div className="shell nav">
        <Link className="brand" href="/">
          <span className="brand-icon">
            <Compass size={21} aria-hidden="true" />
          </span>{" "}
          TripPilot
        </Link>
      </div>
    </header>
  );
}
