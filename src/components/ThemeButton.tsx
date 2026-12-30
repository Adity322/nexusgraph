"use client";

import Icon from "./Icon";

export default function ThemeButton() {
  function toggle() {
    const root = document.documentElement;
    const dark = getComputedStyle(root).colorScheme === "dark";
    root.dataset.theme = dark ? "light" : "dark";
    try {
      localStorage.setItem("ng-theme", root.dataset.theme);
    } catch {
      /* private browser */
    }
  }
  return (
    <button
      type="button"
      aria-label="Switch light or dark theme"
      title="Switch theme"
      className="icon-button theme-button"
      onClick={toggle}
    >
      <Icon name="moon" />
      <Icon name="sun" />
    </button>
  );
}
