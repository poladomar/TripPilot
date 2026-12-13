"use client";
import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  useState,
  type ChangeEventHandler,
  type ReactNode,
} from "react";
import { Button } from "./ui/button";
import type { Result } from "@/lib/actions";
export type Action = (state: Result, form: FormData) => Promise<Result>;
export function Form({
  action,
  children,
  label = "Save",
  className,
  compact = false,
  reset = false,
  confirm,
  auto = false,
  beforeSubmit,
  secondaryAction,
}: {
  action: Action;
  children?: ReactNode;
  label?: string;
  className?: string;
  compact?: boolean;
  reset?: boolean;
  confirm?: string;
  auto?: boolean;
  beforeSubmit?: (form: HTMLFormElement) => boolean;
  secondaryAction?: ReactNode;
}) {
  const [state, dispatch, pending] = useActionState(action, { message: "" });
  const ref = useRef<HTMLFormElement>(null);
  const [toast, setToast] = useState(false);
  const changed = useRef(false);
  useEffect(() => {
    if (!state.message) return;
    if (state.ok && reset) ref.current?.reset();
    const start = setTimeout(() => setToast(true), 0);
    const end = setTimeout(() => setToast(false), 3000);
    return () => {
      clearTimeout(start);
      clearTimeout(end);
    };
  }, [state, reset]);
  const submitButton = (
    <Button
      type="submit"
      disabled={pending}
      variant={compact ? "outline" : "default"}
      size={compact ? "sm" : "default"}
    >
      {pending ? "Saving…" : label}
    </Button>
  );
  return (
    <form
      ref={ref}
      action={dispatch}
      className={className ?? "form"}
      noValidate={Boolean(beforeSubmit)}
      onChange={() => {
        changed.current = true;
      }}
      onBlur={(event) => {
        if (
          auto &&
          changed.current &&
          !pending &&
          !event.currentTarget.contains(event.relatedTarget) &&
          event.currentTarget.checkValidity()
        ) {
          changed.current = false;
          event.currentTarget.requestSubmit();
        }
      }}
      onSubmit={(event) => {
        changed.current = false;
        event.preventDefault();
        if (beforeSubmit?.(event.currentTarget) === false) return;
        if (confirm && !window.confirm(confirm)) return;
        const data = new FormData(event.currentTarget);
        startTransition(() => dispatch(data));
      }}
    >
      {children}
      {secondaryAction ? (
        <div className="form-actions">
          {secondaryAction}
          {submitButton}
        </div>
      ) : (
        submitButton
      )}
      {!state.ok && state.message && (
        <p role="alert" className="error">
          {state.message}
        </p>
      )}
      {state.ok && toast && (
        <div role="status" className="toast">
          {state.message}
        </div>
      )}
    </form>
  );
}
export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="field">
      {label}
      {children}
    </label>
  );
}
export function Select({
  name,
  options,
  value,
  onChange,
}: {
  name: string;
  options: readonly string[];
  value?: string;
  onChange?: ChangeEventHandler<HTMLSelectElement>;
}) {
  return (
    <select name={name} defaultValue={value} onChange={onChange}>
      {options.map((option) => (
        <option key={option}>{option}</option>
      ))}
    </select>
  );
}
