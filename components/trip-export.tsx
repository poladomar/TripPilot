"use client";
import { Download, Printer } from "lucide-react";
import { Field } from "./form";

export function TripExport({ id }: { id: string }) {
  return (
    <section className="panel stack" id="export">
      <h2 className="trip-section-title">
        <Download size={22} aria-hidden="true" /> Export trip
      </h2>
      <form className="form" action={`/trips/${id}/export`} method="get">
        <Field label="Export sections">
          <select name="section">
            <option value="complete">Complete trip</option>
            <option value="itinerary">Itinerary only</option>
            <option value="budget">Budget only</option>
            <option value="checklist">Packing checklist only</option>
          </select>
        </Field>
        <div className="checks">
          <label>
            <input type="checkbox" name="finance" /> Include finances in
            complete trip
          </label>
          <label>
            <input type="checkbox" name="notes" /> Include personal notes
          </label>
        </div>
        <div className="row">
          <button className="button primary" name="format" value="pdf">
            Download PDF
          </button>
          <button className="button outline" name="format" value="ics">
            Download calendar
          </button>
          <button className="button outline" formAction={`/trips/${id}/print`}>
            Print view
          </button>
        </div>
      </form>
    </section>
  );
}

export function PrintButton() {
  return (
    <div className="shell print-toolbar">
      <button
        type="button"
        className="button primary"
        onClick={() => window.print()}
      >
        <Printer size={18} aria-hidden="true" /> Print itinerary
      </button>
    </div>
  );
}
