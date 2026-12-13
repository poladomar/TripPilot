import Link from "next/link";
import { login, register } from "@/lib/actions";
import { Field, Form } from "./form";
export function AuthForm({ create = false }: { create?: boolean }) {
  return (
    <div className="shell page">
      <section className="panel narrow stack">
        <h1>{create ? "Create your account" : "Log in"}</h1>
        <p>
          {create
            ? "Save your trips and manage them from any device."
            : "Open your trip plans and saved destinations."}
        </p>
        <Form
          action={create ? register : login}
          label={create ? "Create account" : "Log in"}
        >
          {create && (
            <Field label="Name">
              <input name="name" autoComplete="name" required maxLength={80} />
            </Field>
          )}
          <Field label="Email">
            <input name="email" type="email" autoComplete="email" required />
          </Field>
          <Field label="Password">
            <input
              name="password"
              type="password"
              autoComplete={create ? "new-password" : "current-password"}
              required
              minLength={create ? 10 : 1}
              maxLength={128}
              placeholder={create ? "At least 10 characters" : undefined}
            />
          </Field>
        </Form>
        <Link className="text-link" href={create ? "/login" : "/register"}>
          {create
            ? "Already have an account? Log in"
            : "New to TripPilot? Create an account"}
        </Link>
      </section>
    </div>
  );
}
