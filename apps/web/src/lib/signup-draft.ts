/** The answers of the Get Started story, kept in this browser until the new member signs in. */
export interface Draft {
  readonly form: Record<string, string>;
  /** Version of the Privacy Policy the member agreed to; only meaningful when `accepted`. */
  readonly policyVersion: string;
  readonly accepted: boolean;
  readonly savedAt: number;
}

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const KEY = "ppidk.signup-draft";
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export const saveDraft = (
  draft: Omit<Draft, "savedAt">,
  store: Store = localStorage,
  now = Date.now(),
) => store.setItem(KEY, JSON.stringify({ ...draft, savedAt: now }));

export const clearDraft = (store: Store = localStorage) => store.removeItem(KEY);

export function loadDraft(store: Store = localStorage, now = Date.now()): Draft | null {
  try {
    const draft = JSON.parse(store.getItem(KEY) ?? "null") as Draft | null;
    const strings = draft && Object.values(draft.form).every((v) => typeof v === "string");
    if (!draft || !strings || typeof draft.policyVersion !== "string") return null;
    if (typeof draft.accepted !== "boolean" || typeof draft.savedAt !== "number") return null;
    if (now - draft.savedAt > MAX_AGE_MS) {
      clearDraft(store);
      return null;
    }
    return draft;
  } catch {
    return null; // unreadable storage or a value that is not ours
  }
}
