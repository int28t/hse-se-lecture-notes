import { docs, subject, topic, type Doc } from "./library";
import { searchFile } from "./catalog.json";

const fold = (s: string) => s.toLowerCase().replaceAll("ё", "е");
const norm = (s: string) =>
  fold(s)
    .replace(/[^\p{L}\p{N}+]+/gu, " ")
    .trim();
const aliases = new Map([
  ["цпт", "центральная предельная теорема"],
  ["збч", "закон больших чисел"],
  ["мо", "математическое ожидание"],
  ["матожидание", "математическое ожидание"],
]);
type Entry = {
  d: Doc;
  page: number;
  y?: number;
  label: string;
  kind: "doc" | "title" | "body";
  name: string;
  text?: string;
};
// Group matching sections only, keeping direct links to both editions.
export const editions = new Map([
  ["tv-winter", "tv-advanced"],
  ["finance-all", "finance-lectures"],
]);
const meta = new Map(
  docs.map((d) => {
    const s = subject(d.subject);
    return [
      d.id,
      {
        d,
        base: norm(
          [s.name, s.title, s.aliases, d.group, d.bundle, d.title].join(" "),
        ),
      },
    ];
  }),
);
const titles: Entry[] = docs.flatMap((d) => [
  { d, label: d.title, name: norm(d.title), page: 1, kind: "doc" as const },
  ...d.outline.map((t) => ({
    d,
    label: t.title,
    name: norm(t.title),
    page: t.page,
    y: t.y ?? undefined,
    kind: "title" as const,
  })),
]);
let loading: Promise<Entry[]> | undefined;
export function loadText() {
  return (loading ??= fetch("./" + searchFile)
    .then(async (response) => {
      if (!response.ok || !response.body)
        throw Error("Search index unavailable");
      const rows: [string, number, number | null, string][] =
        await new Response(
          response.body.pipeThrough(new DecompressionStream("gzip")),
        ).json();
      return rows.map(([id, page, y, text]): Entry => {
        const d = meta.get(id)!.d;
        return {
          d,
          page,
          y: y ?? undefined,
          label:
            (y == null
              ? d.outline.findLast((t) => t.page < page)
              : topic(d, page, y)
            )?.title ?? d.title,
          kind: "body",
          name: norm(text),
          text,
        };
      });
    })
    .catch((e) => {
      loading = undefined;
      throw e;
    }));
}

// Suggest a single edit only for long words, keeping exact matches first.
function near(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return (
    a.slice(i + Number(a.length >= b.length)) ===
    b.slice(i + Number(b.length >= a.length))
  );
}
const vocabulary = [
  ...new Set(
    titles.flatMap((t) => t.name.split(" ")).filter((w) => w.length >= 5),
  ),
];
export function search(
  q: string,
  body: Entry[],
  course: string,
  group: string,
) {
  const raw = norm(q);
  const query = aliases.get(raw) ?? raw;
  const words = query.split(" ");
  type Hit = Entry & { score: number; alternate?: Entry };
  const hits: Hit[] = [];
  const primary = new Map<string, Hit>();
  const seen = new Set<string>();
  function add(t: Entry) {
    const { d, name, kind } = t;
    if ((course && d.subject !== course) || (group && d.group !== group))
      return;
    const base = meta.get(d.id)!.base;
    if (!words.every((w) => name.includes(w) || base.includes(w))) return;
    if (kind === "body" && !words.some((w) => !base.includes(w))) return;
    const key = [d.id, t.page, t.y, kind === "doc"].join("/");
    if (seen.has(key)) return;
    seen.add(key);
    let score =
      (name === query
        ? 12
        : name.includes(query)
          ? 6
          : words.some((w) => name.includes(w))
            ? 2
            : 0) + (kind === "doc" ? 3 : kind === "body" ? -6 : 0);
    // Printed tables of contents are less useful than the actual paragraphs.
    if (t.text && /(?:\.\s*){6}/.test(t.text)) score -= 8;
    const hit = { ...t, score };
    if (kind !== "doc") {
      const id = editions.get(d.id);
      const section = [id ?? d.id, t.page, kind, t.label].join("/");
      const original = primary.get(section);
      if (id && original && (!t.text || t.name === original.name)) {
        original.alternate = t;
        return;
      }
      primary.set(section, hit);
    }
    hits.push(hit);
  }
  if (raw) {
    titles.forEach(add);
    if (raw.length >= 2) body.forEach(add);
  }
  hits.sort((a, b) => b.score - a.score);
  const suggestion =
    !hits.length && raw.length >= 5 && !raw.includes(" ")
      ? vocabulary.find((w) => w !== raw && near(raw, w))
      : undefined;
  return { hits, words, suggestion };
}
export function snippet(text: string, words: string[], clip = true) {
  const terms = words
    .toSorted((a, b) => b.length - a.length)
    .map((w) => w.replaceAll("+", "\\+"));
  const re = new RegExp("(" + terms.join("|") + ")", "gu");
  const lower = fold(text);
  const start = clip ? Math.max(0, lower.search(re) - 52) : 0;
  const slice = clip ? text.slice(start, start + 165) : text;
  const parts = fold(slice).split(re);
  let offset = 0;
  return parts.map((p, i) => {
    const part = slice.slice(offset, offset + p.length);
    offset += p.length;
    return (
      (i === 0 && start ? "…" : "") +
      part +
      (i === parts.length - 1 && start + slice.length < text.length ? "…" : "")
    );
  });
}
