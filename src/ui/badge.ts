const BADGE_ID = "gff-badge";

/** Create or remove the bottom-right settings badge to match the config. */
export function syncBadge(visible: boolean, onOpen: () => void): void {
  const existing = document.getElementById(BADGE_ID);
  if (!visible) {
    existing?.remove();
    return;
  }
  if (existing) return;
  const button = document.createElement("button");
  button.id = BADGE_ID;
  button.type = "button";
  button.className = "gff-badge";
  button.textContent = "Filter";
  button.title = "Open GitHub Feed Filter settings";
  button.setAttribute("aria-label", "Open GitHub Feed Filter settings");
  button.addEventListener("click", onOpen);
  (document.body || document.documentElement).appendChild(button);
}
