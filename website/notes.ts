import { createContext } from "preact";
import { useEffect, useState } from "preact/hooks";
import { tg } from "./telegram";
import { docById, type Doc, type Position } from "./library";
import { compact, locate, type Anchor } from "./anchors";
import { loadText } from "./search";

export const colors = {
  yellow: "Жёлтый",
  mint: "Зелёный",
  sky: "Голубой",
  rose: "Розовый",
};
export type Note = Anchor & {
  uid: string;
  id: string;
  title: string;
  version: string;
  y?: number;
  color: keyof typeof colors;
  comment: string;
  updated: number;
};
export const OpenNotes = createContext<(pos?: Position, draft?: Note) => void>(
  () => {},
);
export function blank(doc: Doc, pos: Position): Note {
  return {
    uid: crypto.randomUUID(),
    id: doc.id,
    title: doc.title,
    version: doc.version,
    page: pos.page,
    y: pos.y,
    quote: "",
    offset: 0,
    before: "",
    after: "",
    color: "yellow",
    comment: "",
    updated: 0,
  };
}
const prefix =
  "hse-notes-annotations-v1:" +
  (tg ? "tg-" + (tg.initDataUnsafe.user?.id ?? "guest") : "web") +
  ":";
export function valid(n: Note) {
  return (
    n &&
    typeof n === "object" &&
    [
      n.id,
      n.uid,
      n.title,
      n.version,
      n.comment,
      n.quote,
      n.before,
      n.after,
    ].every((s) => typeof s === "string") &&
    /^[a-zA-Z0-9_-]+$/.test(n.id) &&
    /^[a-f0-9-]{36}$/.test(n.uid) &&
    typeof n.color === "string" &&
    Object.hasOwn(colors, n.color) &&
    Number.isInteger(n.page) &&
    n.page > 0 &&
    Number.isInteger(n.offset) &&
    n.offset >= 0 &&
    Number.isFinite(n.updated) &&
    (n.y === undefined || Number.isFinite(n.y))
  );
}
const changes = new EventTarget();
function notify() {
  changes.dispatchEvent(new Event("change"));
}
window.addEventListener("storage", (e) => {
  if (!e.key || e.key.startsWith(prefix)) notify();
});
export function allNotes() {
  const list: Note[] = [];
  for (const key of Object.keys(localStorage)) {
    if (!key.startsWith(prefix)) continue;
    const n = JSON.parse(localStorage.getItem(key)!) as Note;
    if (!valid(n) || key !== prefix + n.uid) throw Error();
    list.push(n);
  }
  return list.sort((a, b) => b.updated - a.updated);
}
export function write(n: Note, remove = false, emit = true) {
  if (!valid(n)) throw Error();
  if (remove) localStorage.removeItem(prefix + n.uid);
  else localStorage.setItem(prefix + n.uid, JSON.stringify(n));
  if (emit) notify();
}
export const detached = (n: Note) => docById(n.id)?.version !== n.version;
async function relocate(list: Note[]) {
  const stale = list.filter((n) => n.quote && detached(n) && docById(n.id));
  if (!stale.length) return;
  const rows = await loadText();
  let changed = false;
  const byDoc = new Map(stale.map((n) => [n.id, new Map<number, string>()]));
  for (const t of rows) {
    const pages = byDoc.get(t.d.id);
    if (pages)
      pages.set(t.page, (pages.get(t.page) ?? "") + compact(t.text ?? ""));
  }
  for (const n of stale) {
    const pages = byDoc.get(n.id)!;
    const match = locate(n, pages);
    if (!match) continue;
    // Do not resurrect notes removed or edited while the index was loading.
    const saved = localStorage.getItem(prefix + n.uid);
    if (
      !saved ||
      JSON.parse(saved).version !== n.version ||
      JSON.parse(saved).updated !== n.updated
    )
      continue;
    const text = pages.get(match.page)!;
    const end = match.offset + compact(n.quote).length;
    write(
      {
        ...n,
        page: match.page,
        offset: match.offset,
        version: docById(n.id)!.version,
        y: undefined,
        before: text.slice(Math.max(0, match.offset - 48), match.offset),
        after: text.slice(end, end + 48),
      },
      false,
      false,
    );
    changed = true;
  }
  if (changed) notify();
}
export function useNotes() {
  const [list, set] = useState<Note[]>([]);
  const [error, fail] = useState("");
  useEffect(() => {
    const refresh = () => {
      try {
        const notes = allNotes();
        set(notes);
        fail("");
        void relocate(notes).catch(() =>
          fail("Не удалось обновить привязки. Исходные записи сохранены."),
        );
      } catch {
        fail(
          "Не удалось прочитать заметки. Проверьте доступ к хранилищу браузера.",
        );
      }
    };
    changes.addEventListener("change", refresh);
    refresh();
    return () => changes.removeEventListener("change", refresh);
  }, []);
  return { list, error };
}
let target: Note | undefined;
export function requestFocus(n: Note) {
  target = n;
  setTimeout(() => window.dispatchEvent(new Event("notes-focus")), 60);
  setTimeout(() => {
    if (target === n) target = undefined;
  }, 10000);
}
export function focusMark(n: Note, overlay: HTMLElement) {
  if (n.uid !== target?.uid || !overlay.firstElementChild) return;
  target = undefined;
  const first = overlay.firstElementChild as HTMLElement;
  first.style.scrollMarginTop = Math.min(48, first.offsetTop) + "px";
  first.scrollIntoView({
    block: "start",
    inline: "nearest",
  });
}
