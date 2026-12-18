"use client";

import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { GripVertical, MapPin } from "lucide-react";
import { useState, useTransition, type ReactNode } from "react";
import type { Action } from "./form";

export function ItineraryDrag({
  action,
  revision,
  children,
}: {
  action: Action;
  revision: number;
  children: ReactNode;
}) {
  const [message, setMessage] = useState("");
  const [pending, send] = useTransition();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 7 } }),
    useSensor(KeyboardSensor),
  );
  function drop(event: DragEndEvent) {
    const target = event.over?.data.current;
    if (!target || event.active.id === target.before || pending) return;
    const form = new FormData();
    form.set("operation", "reorderActivity");
    form.set("id", String(event.active.id));
    form.set("dayId", target.dayId);
    form.set("revision", String(revision));
    if (target.before) form.set("before", target.before);
    send(async () => {
      const result = await action({ message: "" }, form);
      setMessage(result.ok ? "Activity order saved." : result.message);
    });
  }
  return (
    <DndContext
      sensors={sensors}
      onDragEnd={drop}
      collisionDetection={(args) => {
        const hits = pointerWithin(args);
        return hits.length ? hits : closestCenter(args);
      }}
      accessibility={{
        screenReaderInstructions: {
          draggable:
            "Use Space to pick up and drop. Use the arrow keys to move. The Move up, Move down and itinerary date controls also change the order.",
        },
        announcements: {
          onDragStart: ({ active }) =>
            `Picked up ${active.data.current?.title ?? "activity"}.`,
          onDragOver: ({ over }) =>
            over
              ? `Over ${over.data.current?.title ?? "day"}.`
              : "Outside a day.",
          onDragEnd: ({ over }) =>
            over
              ? "Drop requested."
              : "Activity returned to its original place.",
          onDragCancel: () => "Movement cancelled.",
        },
      }}
    >
      <div className="stack" aria-busy={pending}>
        {children}
      </div>
      <p role="status" className={message ? undefined : "sr-only"}>
        {pending ? "Saving activity order…" : message}
      </p>
    </DndContext>
  );
}

export function DragActivity({
  id,
  dayId,
  title,
  locked,
  children,
}: {
  id: string;
  dayId: string;
  title: string;
  locked: boolean;
  children: ReactNode;
}) {
  const {
    setNodeRef,
    setActivatorNodeRef,
    attributes,
    listeners,
    transform,
    isDragging,
  } = useDraggable({ id, data: { title }, disabled: locked });
  const { setNodeRef: setTarget, isOver } = useDroppable({
    id: `before-${id}`,
    data: { dayId, before: id, title },
  });
  return (
    <article
      ref={(node) => {
        setTarget(node);
        setNodeRef(node);
      }}
      className="itinerary-activity"
      data-drop={isOver || undefined}
      data-dragging={isDragging || undefined}
      style={
        transform
          ? { transform: `translate3d(${transform.x}px,${transform.y}px,0)` }
          : undefined
      }
    >
      {children}
      {!locked && (
        <button
          className="icon-button activity-drag"
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          aria-label={`Drag ${title}`}
        >
          <GripVertical size={17} aria-hidden="true" />
        </button>
      )}
    </article>
  );
}

export function DayDrop({ dayId, title }: { dayId: string; title: string }) {
  const { setNodeRef, isOver } = useDroppable({
    id: `day-${dayId}`,
    data: { dayId, title },
  });
  return (
    <span className="day-drop" ref={setNodeRef} data-drop={isOver || undefined}>
      Drop at end of day
    </span>
  );
}

export function ShowOnMap({ id, date }: { id: string; date: string }) {
  return (
    <button
      className="button outline small"
      type="button"
      onClick={() => {
        window.dispatchEvent(
          new CustomEvent("trippilot:map", { detail: { id, date } }),
        );
        document.getElementById("trip-map")?.scrollIntoView({ block: "start" });
      }}
    >
      <MapPin size={16} aria-hidden="true" /> Show on map
    </button>
  );
}
