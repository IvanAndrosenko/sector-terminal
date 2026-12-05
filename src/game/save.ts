const KEY = "otherwise-save";

export type Save = {
  cleared: string[];
  muted: boolean;
};

export function loadSave(): Save {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { cleared: [], muted: false };
    const data = JSON.parse(raw) as { cleared?: unknown; muted?: unknown };
    const cleared = Array.isArray(data.cleared)
      ? data.cleared.filter((item): item is string => typeof item === "string")
      : [];
    return { cleared, muted: data.muted === true };
  } catch {
    return { cleared: [], muted: false };
  }
}

export function writeSave(save: Save) {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    // Private mode can refuse storage. The shift still runs.
  }
}
