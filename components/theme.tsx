"use client";
import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
export function Theme() {
  const [theme, setTheme] = useState("system");
  useEffect(() => {
    const stored = localStorage.getItem("trippilot-theme");
    if (stored) {
      document.documentElement.dataset.theme = stored;
    }
  }, []);
  function toggle() {
    const current =
      document.documentElement.dataset.theme ??
      (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    const next = current === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    localStorage.setItem("trippilot-theme", next);
    setTheme(next);
  }
  return (
    <button
      type="button"
      className="icon-button"
      onClick={toggle}
      aria-label="Toggle color theme"
    >
      {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}
