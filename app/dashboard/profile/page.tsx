import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { account, profile } from "@/lib/actions";
import { currencies } from "@/lib/planning";
import { Field, Form, Select } from "@/components/form";
export const metadata = { title: "Profile" };
export default async function Page() {
  const user = await requireUser();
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
