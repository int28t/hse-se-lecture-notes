import { tg, haptic } from "./telegram";
import { record } from "./cloud";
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
  version: string;
  size: number;
  changed: number;
  added: boolean;
  outline: Topic[];
  solutions: {
    title: string;
    parts: { page: number; top: number; bottom: number }[];
  }[];
};
export type Position = { id: string; page: number; y?: number; time?: number };
export const docs: Doc[] = data.docs,
  subjects = data.subjects;
export const subject = (id: string) =>
  subjects.find((s) => s.id === id) ?? subjects[0];
export const docById = (id: string) => docs.find((d) => d.id === id);
export const pdf = (doc: Doc) => "./pdf/" + doc.id + ".pdf?v=" + doc.version;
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
export type Grade = "new" | "review" | "known";
type Settings = {
  hideSolutions: Record<string, boolean>;
  seen: Record<string, string>;
  grades: Record<string, Grade>;
  marks: Position[];
  recent: Position[];
  course: string;
  followTelegram?: boolean;
  theme: "light" | "paper" | "dark";
};
export const prefs: Settings = {
  hideSolutions: {},
  seen: {},
  grades: {},
  marks: [],
  recent: [],
  course: "tv",
  theme: "light",
};
const key = tg
  ? "hse-notes-tg-" + (tg.initDataUnsafe.user?.id ?? "guest")
  : "hse-notes-v1";
try {
  const { dark, ...stored } = JSON.parse(localStorage.getItem(key) || "{}");
  Object.assign(prefs, stored);
  if (!stored.theme && dark) prefs.theme = "dark";
} catch {}
export function save() {
  try {
    localStorage.setItem(key, JSON.stringify(prefs));
  } catch {}
}
export function remember(p: Position) {
  const previous = prefs.recent.find((x) => x.id === p.id);
  if (
    previous === prefs.recent[0] &&
    previous?.page === p.page &&
    previous.y === p.y
  )
    return;
  record(p.id, "pos", [p.page, p.y ?? null]);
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
  haptic();
  record(p.id, "m" + p.page, marked(p) ? null : (p.y ?? -1));
  prefs.marks = marked(p)
    ? prefs.marks.filter((x) => x.id !== p.id || x.page !== p.page)
    : [p, ...prefs.marks];
  save();
}
