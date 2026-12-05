import { describe, expect, it } from "vitest";
import { clearDraft, loadDraft, saveDraft } from "../../apps/web/src/lib/signup-draft";

const memory = () => {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
};
const DAY = 24 * 60 * 60 * 1000;
const draft = { form: { fullName: "Siti" }, policyVersion: "1", accepted: true };

describe("sign-up draft", () => {
  it("keeps the answers for a week, then forgets them", () => {
    const store = memory();
    saveDraft(draft, store, 1000);
    expect(loadDraft(store, 1000 + 6 * DAY)).toEqual({ ...draft, savedAt: 1000 });
    expect(loadDraft(store, 1000 + 8 * DAY)).toBeNull();
    expect(loadDraft(store, 1000)).toBeNull(); // the expired draft was removed
  });

  it("is gone once cleared", () => {
    const store = memory();
    saveDraft(draft, store);
    clearDraft(store);
    expect(loadDraft(store)).toBeNull();
  });

  it("ignores anything that is not a draft", () => {
    const store = memory();
    store.setItem("ppidk.signup-draft", "not json");
    expect(loadDraft(store)).toBeNull();
    store.setItem(
      "ppidk.signup-draft",
      JSON.stringify({ form: { a: 1 }, policyVersion: "1", accepted: true, savedAt: 1 }),
    );
    expect(loadDraft(store, 2)).toBeNull();
    store.setItem(
      "ppidk.signup-draft",
      JSON.stringify({ form: {}, policyVersion: "1", savedAt: 1 }),
    );
    expect(loadDraft(store, 2)).toBeNull(); // no consent flag: not a draft of this version
  });
});
