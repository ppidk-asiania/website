export interface FieldState {
  value: string;
  type: string;
  required: boolean;
  minLength: number;
  min: string;
  max: string;
  hasPattern: boolean;
  patternHint: string | null;
  badInput: boolean;
  typeMismatch: boolean;
  patternMismatch: boolean;
  rangeUnderflow: boolean;
  rangeOverflow: boolean;
}

export interface Requirement {
  text: string;
  met: boolean;
}

const DATE_TYPES = new Set(["date", "datetime-local", "time", "month", "week"]);

export function fieldRequirements(field: FieldState): Requirement[] {
  const filled = field.value.trim() !== "";
  const list: Requirement[] = field.required ? [{ text: "Required", met: filled }] : [];
  if (!filled && !field.badInput) return list;

  if (field.type === "email") {
    list.push({ text: "A valid e-mail address, e.g. name@example.org", met: !field.typeMismatch });
  }
  if (field.type === "url") {
    list.push({ text: "A full link starting with https://", met: !field.typeMismatch });
  }
  if (field.type === "number") list.push({ text: "A number", met: !field.badInput });
  if (field.minLength > 0) {
    list.push({
      text: `At least ${field.minLength} characters`,
      met: field.value.length >= field.minLength,
    });
  }
  if (field.min !== "" || field.max !== "") {
    const met = !field.rangeUnderflow && !field.rangeOverflow;
    const show = (v: string) => (DATE_TYPES.has(field.type) ? v.replace("T", " ") : v);
    if (DATE_TYPES.has(field.type)) {
      if (field.min !== "") list.push({ text: `Not before ${show(field.min)}`, met });
      if (field.max !== "") list.push({ text: `Not after ${show(field.max)}`, met });
    } else if (field.min !== "" && field.max !== "") {
      list.push({ text: `Between ${field.min} and ${field.max}`, met });
    } else {
      list.push({
        text: field.min !== "" ? `At least ${field.min}` : `At most ${field.max}`,
        met,
      });
    }
  }
  if (field.hasPattern) {
    list.push({
      text: field.patternHint || "Matches the required format",
      met: !field.patternMismatch,
    });
  }
  return list;
}
