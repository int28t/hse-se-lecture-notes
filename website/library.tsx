import { createElement } from "preact";
import type { IconNode } from "lucide";
import data from "./catalog.json";

export type Topic = {
  title: string;
  page: number;
  y: number | null;
  depth: number;
};
export type Doc = {
  id: string;
  title: string;
  subject: string;
  group: string;
  bundle: string;
  pages: number;
  path: string;
  outline: Topic[];
};
export type Position = { id: string; page: number; y?: number; time?: number };
export const docs: Doc[] = data.docs,
  subjects = data.subjects;
export const subject = (id: string) =>
  subjects.find((s) => s.id === id) ?? subjects[0];
export const docById = (id: string) => docs.find((d) => d.id === id);
export const pdf = (doc: Doc) => "./pdf/" + doc.id + ".pdf";
export const read = ({ id, page, y }: Position) =>
  "#/read/" + id + "/" + page + (y != null ? "/" + y : "");
export const repo = "https://github.com/int28t/hse-se-lecture-notes";
export function topic(doc: Doc, page: number, y?: number) {
  const here = doc.outline.filter((t) => t.page === page);
  if (here.length)
    return (
      (y == null
        ? undefined
        : here.findLast((t) => t.y != null && t.y >= y - 12)) ?? here[0]
    );
  return doc.outline.findLast((t) => t.page < page);
}
export function Icon({ icon }: { icon: IconNode }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.75"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      {icon.map(([tag, props]) => createElement(tag, props))}
    </svg>
  );
}
export function Button({
  icon,
  label,
  onClick,
  active = false,
}: {
  icon: IconNode;
  label: string;
  onClick: () => void;
  active?: boolean;
}) {
  return (
    <button
      aria-label={label}
      title={label}
      class={"icon " + (active ? "active" : "")}
      onClick={onClick}
    >
      <Icon icon={icon} />
    </button>
  );
}
type Settings = {
  marks: Position[];
  recent: Position[];
  course: string;
  dark: boolean;
};
export const prefs: Settings = {
  marks: [],
  recent: [],
  course: "tv",
  dark: false,
};
const key = "hse-notes-v1";
try {
  Object.assign(prefs, JSON.parse(localStorage.getItem(key) || "{}"));
} catch {}
export function save() {
  try {
    localStorage.setItem(key, JSON.stringify(prefs));
  } catch {}
}
export function remember(p: Position) {
  prefs.recent = [
    { ...p, time: Date.now() },
    ...prefs.recent.filter((x) => x.id !== p.id),
  ];
  save();
}
export function marked(p: Position) {
  return prefs.marks.some((x) => x.id === p.id && x.page === p.page);
}
export function toggle(p: Position) {
  prefs.marks = marked(p)
    ? prefs.marks.filter((x) => x.id !== p.id || x.page !== p.page)
    : [p, ...prefs.marks];
  save();
}
const norm = (s: string) =>
  s
    .toLowerCase()
    .replaceAll("ё", "е")
    .replace(/[^а-яa-z0-9+]+/g, " ")
    .trim();
const index = docs.flatMap((d) => {
  const s = subject(d.subject);
  const base = norm(
    [s.name, s.title, s.aliases, d.group, d.bundle, d.title].join(" "),
  );
  return [
    { label: d.title, page: 1, y: undefined as number | undefined },
    ...d.outline.map((t) => ({
      label: t.title,
      page: t.page,
      y: t.y ?? undefined,
    })),
  ].map((t, i) => ({
    ...t,
    d,
    full: i ? base + " " + norm(t.label) : base,
    name: norm(t.label),
    heading: i > 0,
  }));
});
export function search(q: string) {
  const query = norm(q),
    words = query.split(" ");
  if (!query) return [];
  return index
    .filter((t) => words.every((w) => t.full.includes(w)))
    .map((t) => ({
      ...t,
      score:
        (t.name === query
          ? 10
          : t.name.includes(query)
            ? 6
            : words.some((w) => t.name.includes(w))
              ? 2
              : 0) + (t.heading ? 0 : 3),
    }))
    .sort((a, b) => b.score - a.score);
}
