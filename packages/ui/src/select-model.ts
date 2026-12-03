export interface OptionItem {
  value: string;
  label: string;
  disabled: boolean;
}

interface ElementLike {
  type: unknown;
  props: { value?: unknown; disabled?: unknown; children?: unknown };
}

const isElement = (node: unknown): node is ElementLike =>
  typeof node === "object" && node !== null && "type" in node && "props" in node;

const textOf = (node: unknown): string =>
  Array.isArray(node)
    ? node.map(textOf).join("")
    : typeof node === "string" || typeof node === "number"
      ? String(node)
      : "";

export function optionsFrom(children: unknown): OptionItem[] {
  if (Array.isArray(children)) return children.flatMap(optionsFrom);
  if (!isElement(children)) return [];
  if (children.type !== "option") return optionsFrom(children.props.children);
  const label = textOf(children.props.children);
  const { value, disabled } = children.props;
  const text = typeof value === "string" || typeof value === "number" ? String(value) : label;
  return [{ value: text, label, disabled: disabled === true }];
}

export const needsSearch = (options: readonly OptionItem[]): boolean => options.length > 5;

const fold = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();

export function filterOptions(options: readonly OptionItem[], query: string): OptionItem[] {
  const q = fold(query);
  return options.filter((option) => fold(option.label).includes(q));
}
