import type { Activity, ChecklistItem, ItineraryDay } from "@prisma/client";
import {
  BadgeCheck,
  ChevronDown,
  ClipboardCheck,
  Clock3,
  Moon,
  Route,
  Sun,
  Sunrise,
} from "lucide-react";
import {
  checklistCategories,
  major,
  money,
  periods,
  tripDayLabel,
} from "@/lib/planning";
import { Field, Form, Select, type Action } from "./form";
import { TripButton } from "./budget";
import { ActivityPhoto } from "./activity-photo";

const periodIcons = { Morning: Sunrise, Afternoon: Sun, Evening: Moon };
function ActivityFields({
  item,
  days,
  dayId,
  currency,
  selectDay,
}: {
  item?: Activity;
  days: ItineraryDay[];
  dayId: string;
  currency: string;
  selectDay?: boolean;
}) {
  return (
    <>
      <input type="hidden" name="operation" value="activity" />
      {item && <input type="hidden" name="id" value={item.id} />}
      {selectDay ? (
        <Field label="Itinerary date">
          <select name="dayId" defaultValue={dayId}>
            {days.map((day) => (
              <option key={day.id} value={day.id}>
                {day.date}
              </option>
            ))}
          </select>
        </Field>
      ) : (
        <input type="hidden" name="dayId" value={dayId} />
      )}
      <Field label="Activity name">
        <input
          name="title"
          required
          maxLength={120}
          defaultValue={item?.title}
        />
      </Field>
      <div className="two">
        <Field label="Time of day">
          <Select name="period" options={periods} value={item?.period} />
        </Field>
        <Field label="Duration in minutes">
          <input
            name="duration"
            type="number"
            min="1"
            max="1440"
            defaultValue={item?.duration ?? 60}
            required
          />
        </Field>
        <Field label="Transportation suggestion">
          <input
            name="transportation"
            maxLength={120}
            defaultValue={item?.transportation ?? "Walking"}
            required
          />
        </Field>
        <Field label={"Your estimated expense (" + currency + ")"}>
          <input
            name="estimate"
            type="number"
            min="0"
            max="10000000"
            step={currency === "JPY" ? 1 : 0.01}
            defaultValue={
              item?.estimate == null
                ? undefined
                : major(item.estimate, currency)
            }
          />
        </Field>
      </div>
      <Field label="Activity notes">
        <textarea name="notes" maxLength={2000} defaultValue={item?.notes} />
      </Field>
      <details>
        <summary>Map coordinates (optional)</summary>
        <div className="two">
          <Field label="Activity latitude">
            <input
              name="latitude"
              type="number"
              step="any"
              min="-90"
              max="90"
              defaultValue={item?.latitude ?? undefined}
            />
          </Field>
          <Field label="Activity longitude">
            <input
              name="longitude"
              type="number"
              step="any"
              min="-180"
              max="180"
              defaultValue={item?.longitude ?? undefined}
            />
          </Field>
        </div>
      </details>
    </>
  );
}
export function Itinerary({
  days,
  currency,
  action,
}: {
  days: (ItineraryDay & { activities: Activity[] })[];
  currency: string;
  action: Action;
}) {
  return (
    <section className="panel stack trip-itinerary" id="itinerary">
      <div className="trip-section-heading">
        <div>
          <h2>
            <Route size={22} aria-hidden="true" /> Day-by-day itinerary
          </h2>
          <p>
            {days.length} {days.length === 1 ? "day" : "days"} of suggested
            activities
            <span className="activity-photo-note"> · Illustrative photos</span>
          </p>
        </div>
        <TripButton
          action={action}
          operation="regenerate"
          label="Regenerate itinerary"
          confirm="Replace all activities with a new itinerary? Day notes will be kept."
        />
      </div>
      {days.map((day, index) => (
        <details
          className="itinerary-day"
          key={day.id}
          open={index === 0 || undefined}
        >
          <summary>
            <strong>Day {index + 1}</strong>
            <time dateTime={day.date}>{tripDayLabel(day.date)}</time>
            <span className="day-activity-count">
              {day.activities.length}{" "}
              {day.activities.length === 1 ? "activity" : "activities"}
            </span>
            <ChevronDown size={18} aria-hidden="true" />
          </summary>
          <div className="stack itinerary-day-body">
            {day.activities.map((item, position) => {
              const PeriodIcon =
                periodIcons[item.period as keyof typeof periodIcons] ?? Clock3;
              return (
                <article className="itinerary-activity" key={item.id}>
                  <span className="activity-period-icon">
                    <PeriodIcon size={19} aria-hidden="true" />
                  </span>
                  <div className="stack tight activity-content">
                    <div className="activity-intro">
                      <div className="stack tight">
                        <div className="activity-period">
                          <span>{item.period}</span>
                          {item.completed && (
                            <span className="activity-completed">
                              <BadgeCheck size={16} aria-hidden="true" />{" "}
                              Completed
                            </span>
                          )}
                        </div>
                        <h3>{item.title}</h3>
                        <p className="activity-meta">
                          <Clock3 size={15} aria-hidden="true" />{" "}
                          {item.duration} min · {item.transportation}
                          {item.estimate !== null
                            ? " · Estimated " + money(item.estimate, currency)
                            : ""}
                        </p>
                      </div>
                      <ActivityPhoto title={item.title} />
                    </div>
                    {item.notes && (
                      <p className="activity-notes">{item.notes}</p>
                    )}
                    <div className="row activity-actions">
                      <TripButton
                        action={action}
                        id={item.id}
                        operation="toggleActivity"
                        label={
                          item.completed ? "Mark incomplete" : "Mark completed"
                        }
                      />
                      {position > 0 && (
                        <TripButton
                          action={action}
                          id={item.id}
                          operation="moveUp"
                          label="Move up"
                        />
                      )}
                      {position < day.activities.length - 1 && (
                        <TripButton
                          action={action}
                          id={item.id}
                          operation="moveDown"
                          label="Move down"
                        />
                      )}
                    </div>
                    <details className="activity-edit">
                      <summary>Edit or move activity</summary>
                      <Form action={action} label="Save activity" auto>
                        <ActivityFields
                          item={item}
                          days={days}
                          dayId={day.id}
                          currency={currency}
                          selectDay
                        />
                      </Form>
                      <TripButton
                        action={action}
                        id={item.id}
                        operation="deleteActivity"
                        label="Delete activity"
                        confirm="Delete this activity?"
                      />
                    </details>
                  </div>
                </article>
              );
            })}
            {!day.activities.length && <p>No activities for this day.</p>}
            <details>
              <summary>Add an activity</summary>
              <Form action={action} label="Add activity" reset>
                <ActivityFields
                  days={days}
                  dayId={day.id}
                  currency={currency}
                />
              </Form>
            </details>
            <Form action={action} label="Save day notes" auto>
              <input type="hidden" name="operation" value="dayNotes" />
              <input type="hidden" name="id" value={day.id} />
              <Field label="Personal notes">
                <textarea
                  name="notes"
                  defaultValue={day.notes}
                  maxLength={2000}
                />
              </Field>
            </Form>
          </div>
        </details>
      ))}
    </section>
  );
}
export function Checklist({
  items,
  action,
}: {
  items: ChecklistItem[];
  action: Action;
}) {
  const completed = items.filter((item) => item.completed).length;
  return (
    <section className="panel stack" id="checklist">
      <h2 className="trip-section-title">
        <ClipboardCheck size={22} aria-hidden="true" /> Travel checklist
      </h2>
      <label className="field">
        {completed} of {items.length} items completed
        <progress value={completed} max={Math.max(1, items.length)} />
      </label>
      {items.map((item) => (
        <div className="stack tight list-row" key={item.id}>
          <div>
            <strong>{item.completed ? <s>{item.title}</s> : item.title}</strong>
            <p>{item.category}</p>
          </div>
          <div className="row">
            <TripButton
              action={action}
              id={item.id}
              operation="toggleItem"
              label={(item.completed ? "Undo " : "Complete ") + item.title}
            />
          </div>
          <details style={{ width: "100%" }}>
            <summary>Edit {item.title}</summary>
            <Form action={action} label="Save item">
              <input type="hidden" name="operation" value="item" />
              <input type="hidden" name="id" value={item.id} />
              <Field label="Checklist item">
                <input
                  name="title"
                  required
                  maxLength={120}
                  defaultValue={item.title}
                />
              </Field>
              <Field label="Checklist category">
                <Select
                  name="category"
                  options={checklistCategories}
                  value={item.category}
                />
              </Field>
            </Form>
            <TripButton
              action={action}
              id={item.id}
              operation="deleteItem"
              label="Delete item"
              confirm="Delete this checklist item?"
            />
          </details>
        </div>
      ))}
      {!items.length && <p>No checklist items yet.</p>}
      <details>
        <summary>Add a checklist item</summary>
        <Form action={action} label="Add item" reset>
          <input type="hidden" name="operation" value="item" />
          <Field label="Checklist item">
            <input name="title" required maxLength={120} />
          </Field>
          <Field label="Checklist category">
            <Select name="category" options={checklistCategories} />
          </Field>
        </Form>
      </details>
    </section>
  );
}
