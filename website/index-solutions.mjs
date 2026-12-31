// Only use layouts with a verified question hierarchy. Coordinates in PDF
// space run from bottom to top. Save fractions so zooming needs no reindexing.
export const supported = new Set([
  "tv-seminars",
  "finance-seminars",
  "algo-seminars",
  "dm-seminars",
]);

export function solutionPage(page, items) {
  const height = page.view[3] - page.view[1];
  const markers = [];
  for (const item of items) {
    if (!("str" in item)) continue;
    const label = item.str.trim();
    if (!/^(Решение[.:]?|Доказательство|Ответ|Способ 1)$/.test(label)) continue;
    const y = item.transform[5] - page.view[1];
    markers.push({ label, y, top: y + item.height + 5 });
  }
  return { height, markers };
}

export function solutionRegions(doc, pages) {
  const result = [];
  const headings = doc.outline.filter((t) => t.depth <= 1 && t.y != null);
  for (const [i, t] of headings.entries()) {
    if (
      t.depth !== 1 ||
      (!/(?:^| )Задача \d+/.test(t.title) &&
        !(doc.id === "dm-seminars" && /^\d+\.\d+ \d+$/.test(t.title)))
    )
      continue;
    const end = headings[i + 1] ?? { page: doc.pages, y: 44 };
    let started = false;
    const parts = [];
    for (let page = t.page; page <= end.page; page++) {
      const { height, markers } = pages[page - 1];
      const from = page === t.page ? t.y : height;
      const to = page === end.page ? end.y : 44;
      let top = height;
      if (!started) {
        const marker = markers.find((m) => m.y < from && m.y > to);
        if (!marker) continue;
        top = Math.min(from, marker.top);
        started = true;
      } else if (page === end.page && to >= height - 60) break;
      if (top > to)
        parts.push({ page, top: 1 - top / height, bottom: to / height });
    }
    if (parts.length) result.push({ title: t.title, parts });
  }
  return result;
}
