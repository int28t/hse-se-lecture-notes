import { useEffect, useMemo, useState } from "preact/hooks";
import { docs, read, type Doc, type Topic } from "./library";
import { editions, loadText } from "./search";

const clean = (s: string) =>
  s
    .toLowerCase()
    .replaceAll("ё", "е")
    .replace(/^[\divx.]+\s+/, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
const concepts = [
  /байес/,
  /нормальн[а-я]+ распределен/,
  /формул[а-я]+ полной вероятности/,
  /закон[а-я]* больших чисел/,
  /центральн[а-я]+ предельн[а-я]+ теорем/,
  /математическ[а-я]+ ожидани/,
  /условн[а-я]+ вероятност/,
  /схем[а-я]+ бернулли/,
  /пуассон/,
  /функци[а-я]+ распределения/,
  /ковариаци/,
  /характеристическ[а-я]+ функци/,
  /дисконтировани/,
  /аннуитет/,
  /облигаци/,
  /сортировк[а-я]+ слиянием/,
];
type Sections = Awaited<ReturnType<typeof loadText>>;
const edition = (id: string) => editions.get(id) ?? id;

function matches(doc: Doc, current: Topic, sections: Sections) {
  const name = clean(current.title);
  const source = sections.find(
    (t) => t.d === doc && t.page === current.page && t.y == current.y,
  );
  const tags = concepts.filter(
    (re) =>
      re.test(name) || (/^задача/.test(name) && source && re.test(source.name)),
  );
  const found = new Map<
    string,
    { url: string; label: string; title: string; page: number; score: number }
  >();
  function consider(
    d: Doc,
    label: string,
    page: number,
    y?: number | null,
    text?: string,
  ) {
    if (d.subject !== doc.subject || edition(d.id) === edition(doc.id)) return;
    const target = clean(label);
    const exact =
      name.length >= 8 &&
      !/^(задача|лекция|введение|определения|содержание|семинар|пример)( |$)/.test(
        name,
      ) &&
      target === name;
    const score = exact
      ? 3
      : tags.some((re) => re.test(target))
        ? 2
        : text && tags.some((re) => re.test(text))
          ? 1
          : 0;
    if (score > (found.get(edition(d.id))?.score ?? 0))
      found.set(edition(d.id), {
        url: read({ id: d.id, page, y: y ?? undefined }),
        label,
        title: d.title,
        page,
        score,
      });
  }
  for (const d of docs)
    for (const t of d.outline) consider(d, t.title, t.page, t.y);
  if (tags.length)
    for (const t of sections) {
      if (t.y == null && t.d.outline.length) continue;
      consider(t.d, t.label, t.page, t.y, t.name);
    }
  return [...found.values()].sort((a, b) => b.score - a.score).slice(0, 6);
}
export function Related({ doc, current }: { doc: Doc; current: Topic }) {
  const [rows, set] = useState<Sections>();
  const [failed, fail] = useState(false);
  useEffect(() => {
    loadText()
      .then(set)
      .catch(() => fail(true));
  }, []);
  const links = useMemo(
    () => matches(doc, current, rows ?? []),
    [doc, current, rows],
  );
  return (
    <div class="related results">
      <small>{current.title}</small>
      {links.map((t) => (
        <a href={t.url}>
          {t.label}
          {t.title === t.label ? null : <small>{t.title}</small>}
          <small>Стр. {t.page}</small>
        </a>
      ))}
      {!rows && !failed ? (
        <p>Поиск по тексту…</p>
      ) : (
        !links.length && <p>В других конспектах совпадений нет.</p>
      )}
      {failed && <small>Доступны только совпадения в оглавлениях.</small>}
    </div>
  );
}
