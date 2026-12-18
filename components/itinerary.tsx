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
import {
  DayDrop,
  DragActivity,
  ItineraryDrag,
  ShowOnMap,
} from "./itinerary-drag";
import { formatMinute, scheduledStart, scheduleWarnings, timeOfDay } from "@/lib/schedule";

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
        <Field label="Start time">
          <input
            name="startTime"
            type="time"
            defaultValue={item ? formatMinute(scheduledStart(item)) : undefined}
          />
        </Field>
        <Field label="Category">
          <input
            name="category"
            maxLength={80}
            defaultValue={item?.category ?? ""}
            placeholder="e.g. Sightseeing"
          />
        </Field>
        <Field label="Time of day without a start time">
          <Select name="period" options={periods} value={item ? timeOfDay(scheduledStart(item)) : undefined} />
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
      <label className="row">
        <input
          type="checkbox"
          name="fixedTime"
          defaultChecked={item?.fixedTime}
        />{" "}
        Keep this start time when reordering
      </label>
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
  destination,
  days,
  currency,
  action,
  transport,
  revision,
  canUndo,
}: {
  destination: string;
  days: (ItineraryDay & { activities: Activity[] })[];
  currency: string;
  action: Action;
  transport: string;
  revision: number;
  canUndo: boolean;
}) {
  return (
    <section className="panel stack trip-itinerary" id="itinerary">
      <div className="trip-section-heading">
        <div>
          <h2>
            <Route size={22} aria-hidden="true" /> Day-by-day itinerary
          </h2>
          <p>
            Check hours and entry fees before visiting
            <span className="activity-photo-note"> · Illustrative photos</span>
          </p>
        </div>
        <TripButton
          action={action}
          operation="regenerate"
          label="Regenerate itinerary"
          confirm="Replace suggested activities? Your own activities, locked stops and day notes will stay."
        />
      </div>
      <details className="itinerary-options">
        <summary>Regeneration options</summary>
        <Form
          action={action}
          label="Regenerate including manual activities"
          confirm="Replace unlocked activities, including manually entered ones?"
          compact
        >
          <input type="hidden" name="operation" value="regenerate" />
          <input type="hidden" name="replaceManual" value="on" />
          <p>
            Locked activities and day notes stay when you regenerate.
          </p>
        </Form>
      </details>
      {canUndo && (
        <TripButton
          action={action}
          operation="undoItinerary"
          label="Undo last itinerary change"
        />
      )}
      <ItineraryDrag action={action} revision={revision}>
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
              {scheduleWarnings(day.activities, transport).map((issue) => (
                <p className="schedule-warning" key={issue}>
                  {issue}
                </p>
              ))}
              {day.activities.map((item, position) => {
                const start = scheduledStart(item);
                const period = timeOfDay(start);
                const PeriodIcon = periodIcons[period];
                return (
                  <DragActivity
                    id={item.id}
                    dayId={day.id}
                    title={item.title}
                    locked={item.locked}
                    key={item.id}
                  >
                    <span className="activity-period-icon">
                      <PeriodIcon size={19} aria-hidden="true" />
                    </span>
                    <div className="stack tight activity-content">
                      <div className="activity-intro">
                        <div className="stack tight">
                          <div className="activity-period">
                            <span>{period}</span>
                            {item.locked && <span className="tag">Locked</span>}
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
                            {formatMinute(start)}–
                            {formatMinute(start + item.duration)}{" "}
                            · {item.duration} min · {item.transportation}
                            {item.estimate !== null
                              ? " · Estimated " + money(item.estimate, currency)
                              : ""}
                          </p>
                        </div>
                        <ActivityPhoto title={item.title} />
                      </div>
                      {item.plannedFor && item.plannedFor !== destination && (
                        <p className="activity-source">
                          Planned for {item.plannedFor}
                        </p>
                      )}
                      {item.origin === "generated" && !item.sourceName && (
                        <p className="activity-source">Suggested activity</p>
                      )}
                      {item.description && <p>{item.description}</p>}
                      {item.sourceUrl && (
                        <a
                          className="text-link"
                          href={item.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {item.sourceName ?? "Place information"}
                        </a>
                      )}
                      {!item.sourceUrl && item.sourceName && (
                        <p className="activity-source">{item.sourceName}</p>
                      )}
                      {item.notes && (
                        <p className="activity-notes">{item.notes}</p>
                      )}
                      <div className="row activity-actions">
                        <TripButton
                          action={action}
                          id={item.id}
                          operation="toggleActivity"
                          label={
                            item.completed
                              ? "Mark incomplete"
                              : "Mark completed"
                          }
                        />
                        <TripButton
                          action={action}
                          id={item.id}
                          operation="toggleLock"
                          label={
                            item.locked ? "Unlock activity" : "Lock activity"
                          }
                        />
                        {item.latitude !== null && item.longitude !== null && (
                          <ShowOnMap id={item.id} date={day.date} />
                        )}
                        {!item.locked && position > 0 && (
                          <TripButton
                            action={action}
                            id={item.id}
                            operation="moveUp"
                            label="Move up"
                          />
                        )}
                        {!item.locked &&
                          position < day.activities.length - 1 && (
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
                          operation="duplicateActivity"
                          label="Duplicate activity"
                        />
                        {!item.locked && (
                          <TripButton
                            action={action}
                            id={item.id}
                            operation="deleteActivity"
                            label="Delete activity"
                            confirm="Delete this activity?"
                          />
                        )}
                      </details>
                    </div>
                  </DragActivity>
                );
              })}
              {!day.activities.length && <p>No activities for this day.</p>}
              <DayDrop dayId={day.id} title={`Day ${index + 1}`} />
              <TripButton
                action={action}
                id={day.id}
                operation="regenerate"
                label="Regenerate this day"
                confirm="Replace generated activities for this day? Locked activities and notes will stay."
              />
              <details>
                <summary>Alternative activity ideas</summary>
                <ul className="activity-alternatives">
                  <li>
                    Visit a museum or gallery if the weather is unsuitable.
                  </li>
                  <li>
                    Look for a local park or public square for an outdoor break.
                  </li>
                  <li>
                    Explore a nearby market or café for a flexible meal break.
                  </li>
                </ul>
              </details>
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
      </ItineraryDrag>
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
