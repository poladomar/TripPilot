import Link from "next/link";
import { currentSession, requireUser } from "@/lib/auth";
import { account, profile, revokeSession } from "@/lib/actions";
import { db } from "@/lib/db";
import { currencies } from "@/lib/planning";
import { Field, Form, Select } from "@/components/form";
export const metadata = { title: "Profile" };
export default async function Page() {
  const user = await requireUser();
  const current = await currentSession();
  const sessions = await db.session.findMany({
    where: { userId: user.id, expiresAt: { gt: new Date() } },
    select: { id: true, createdAt: true, expiresAt: true },
    orderBy: { createdAt: "desc" },
  });
  return (
    <div className="shell page stack">
      <Link href="/dashboard" className="text-link">
        ← Dashboard
      </Link>
      <h1>Your profile</h1>
      <div className="two">
        <section className="panel stack">
          <h2>Personal details</h2>
          <p>{user.email}</p>
          <Form action={profile}>
            <Field label="Name">
              <input
                name="name"
                defaultValue={user.name}
                required
                maxLength={80}
              />
            </Field>
            <Field label="Preferred currency">
              <Select
                name="currency"
                options={currencies}
                value={user.preferences?.currency}
              />
            </Field>
            <Field label="Time zone">
              <input
                name="timeZone"
                defaultValue={user.preferences?.timeZone ?? "Europe/Riga"}
                required
                maxLength={80}
                aria-describedby="zone-example"
              />
            </Field>
            <p id="zone-example">
              Enter a time zone such as Europe/Riga or America/New_York.
            </p>
          </Form>
        </section>
        <section className="panel stack">
          <h2>Change password</h2>
          <Form action={account} label="Change password" reset>
            <input type="hidden" name="operation" value="password" />
            <Field label="Current password">
              <input
                name="current"
                type="password"
                autoComplete="current-password"
                required
              />
            </Field>
            <Field label="New password">
              <input
                name="password"
                type="password"
                autoComplete="new-password"
                minLength={10}
                required
              />
            </Field>
          </Form>
        </section>
      </div>
      <section className="panel stack">
        <h2>Active sessions</h2>
        <ul>
          {sessions.map((session) => (
            <li
              className="list-row"
              key={session.id ?? session.createdAt.toISOString()}
            >
              <div>
                <strong>
                  {session.id === current?.id
                    ? "This device"
                    : "Browser session"}
                </strong>
                <p>
                  Started {session.createdAt.toISOString().slice(0, 10)} ·
                  Expires {session.expiresAt.toISOString().slice(0, 10)}
                </p>
              </div>
              {session.id && session.id !== current?.id && (
                <Form
                  action={revokeSession}
                  label="Revoke session"
                  compact
                  className="inline"
                >
                  <input type="hidden" name="sessionId" value={session.id} />
                </Form>
              )}
            </li>
          ))}
        </ul>
        <Form
          action={revokeSession}
          label="Log out from all devices"
          compact
          confirm="Log out this browser and all your other sessions?"
        >
          <input type="hidden" name="sessionId" value="all" />
        </Form>
      </section>
      <section className="panel stack">
        <h2>Delete account</h2>
        <p>
          Deleting your account permanently removes your trips, settings and
          saved places.
        </p>
        <Form
          action={account}
          label="Delete account"
          confirm="Permanently delete your account and all trips?"
        >
          <input type="hidden" name="operation" value="delete" />
          <div className="two">
            <Field label="Current password">
              <input
                name="current"
                type="password"
                autoComplete="current-password"
                required
              />
            </Field>
            <Field label="Type DELETE to confirm">
              <input name="confirm" required />
            </Field>
          </div>
        </Form>
      </section>
    </div>
  );
}
