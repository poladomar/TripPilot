"use client";
import Link from "next/link";
import { Copy, Link2 } from "lucide-react";
import { useActionState, useState } from "react";
import type { DocumentSections } from "@/lib/trip-document";
import type { ShareResult } from "@/lib/sharing";
import { Field } from "./form";

export function ShareControls({
  tripId,
  settings,
  defaultExpiry,
  action,
}: {
  tripId: string;
  settings?: DocumentSections & { expiry: string };
  defaultExpiry: string;
  action: (state: ShareResult, form: FormData) => Promise<ShareResult>;
}) {
  const [result, dispatch, pending] = useActionState(action, { message: "" });
  const [copyStatus, setCopyStatus] = useState("");
  const [host, setHost] = useState("");
  async function copyLink() {
    if (!result.path) return;
    const url = new URL(result.path, window.location.origin).href;
    setHost(window.location.origin);
    try {
      await navigator.clipboard.writeText(url);
      setCopyStatus("Link copied.");
    } catch {
      setCopyStatus("Select and copy the link from the field.");
    }
  }
  return (
    <section className="panel stack" id="sharing">
      <h2 className="trip-section-title">
        <Link2 size={22} aria-hidden="true" /> Share trip
      </h2>
      <p>Anyone with the unexpired link can view the sections you select.</p>
      <form action={dispatch} className="form">
        <Field label="Share link expires on (UTC)">
          <input
            name="expiry"
            type="date"
            defaultValue={settings?.expiry ?? defaultExpiry}
            required
          />
        </Field>
        <fieldset>
          <legend>Shared sections</legend>
          <div className="checks">
            <label>
              <input
                type="checkbox"
                name="itinerary"
                defaultChecked={settings?.itinerary ?? true}
              />{" "}
              Itinerary
            </label>
            <label>
              <input
                type="checkbox"
                name="budget"
                defaultChecked={settings?.budget ?? false}
              />{" "}
              Financial information
            </label>
            <label>
              <input
                type="checkbox"
                name="checklist"
                defaultChecked={settings?.checklist ?? false}
              />{" "}
              Packing checklist
            </label>
            <label>
              <input
                type="checkbox"
                name="notes"
                defaultChecked={settings?.notes ?? false}
              />{" "}
              Personal notes
            </label>
          </div>
        </fieldset>
        <div className="row">
          <button type="submit" className="button primary" disabled={pending}>
            {pending
              ? "Saving…"
              : settings
                ? "Regenerate link"
                : "Create sharing link"}
          </button>
          {settings && (
            <>
              <button
                type="submit"
                name="operation"
                value="revoke"
                formNoValidate
                className="button outline"
                disabled={pending}
              >
                Revoke link
              </button>
              <Link
                className="text-link"
                href={`/trips/${tripId}/share-preview`}
              >
                Preview shared trip
              </Link>
            </>
          )}
        </div>
      </form>
      {result.path && (
        <div className="stack tight">
          <Field label="Private sharing link">
            <input
              value={host ? host + result.path : result.path}
              readOnly
              onFocus={(event) => {
                setHost(window.location.origin);
                event.currentTarget.select();
              }}
            />
          </Field>
          <div className="row">
            <button
              type="button"
              className="button outline small"
              onClick={copyLink}
            >
              <Copy size={17} aria-hidden="true" /> Copy link
            </button>
            <a
              className="text-link"
              href={result.path}
              target="_blank"
              rel="noreferrer"
            >
              Open shared view
            </a>
          </div>
          {copyStatus && <p role="status">{copyStatus}</p>}
        </div>
      )}
      {result.message && (
        <p role={result.ok ? "status" : "alert"}>{result.message}</p>
      )}
    </section>
  );
}
