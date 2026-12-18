"use client";

import { ChevronDown, LogOut, Settings } from "lucide-react";
import Link from "next/link";
import { useId, useRef, useState } from "react";
import { logout } from "@/lib/actions";

export function AccountMenu({ name }: { name: string }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => Array.from(part)[0]).join("").toUpperCase();
  return (
    <div className="account-menu"
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
      onKeyDown={(event) => { if (event.key === "Escape" && open) { setOpen(false); trigger.current?.focus(); } }}>
      <button className="account-trigger" type="button" ref={trigger} aria-expanded={open} aria-controls={menuId} onClick={() => setOpen(!open)}>
        <span className="avatar">{initials}</span>
        <span className="sr-only">Account menu for {name}</span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      <div id={menuId} className="account-options" hidden={!open}>
        <strong>{name}</strong>
        <Link href="/dashboard/profile" onClick={() => setOpen(false)}><Settings size={17} aria-hidden="true" /> Profile settings</Link>
        <form action={logout}><button type="submit"><LogOut size={17} aria-hidden="true" /> Log out</button></form>
      </div>
    </div>
  );
}
