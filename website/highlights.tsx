import { useContext, useEffect, useState } from "preact/hooks";
import type { RefObject } from "preact";
import type { PDFViewer } from "pdfjs-dist/web/pdf_viewer.mjs";
import { type Doc } from "./library";
import {
  blank,
  focusMark,
  colors,
  detached,
  OpenNotes,
  useNotes,
  write,
  type Note,
} from "./notes";
import { compact, locate } from "./anchors";

function selectionNote(doc: Doc, frame: HTMLElement, viewer: PDFViewer) {
  const sel = getSelection();
  if (!sel?.rangeCount || sel.isCollapsed) return;
  const range = sel.getRangeAt(0);
  const layer =
    range.startContainer.parentElement?.closest<HTMLElement>(".textLayer");
  if (!layer || !frame.contains(layer) || !layer.contains(range.endContainer))
    return;
  const page = Number(layer.closest<HTMLElement>(".page")?.dataset.pageNumber);
  const quote = range.toString().trim();
  const needle = compact(quote);
  if (!needle || !page) return;
  const prefix = range.cloneRange();
  prefix.selectNodeContents(layer);
  prefix.setEnd(range.startContainer, range.startOffset);
  const text = compact(layer.textContent ?? "");
  const offset = compact(prefix.toString()).length;
  const end = offset + needle.length;
  const rect = range.getBoundingClientRect();
  const box = layer.getBoundingClientRect();
  const y = Math.round(
    viewer
      .getPageView(page - 1)
      .viewport.convertToPdfPoint(0, rect.top - box.top - 16)[1],
  );
  return {
    note: {
      ...blank(doc, { id: doc.id, page, y }),
      quote,
      offset,
      before: text.slice(Math.max(0, offset - 48), offset),
      after: text.slice(end, end + 48),
    },
    rect,
  };
}

// Rebuild the DOM range after PDF.js replaces spans (zoom, search, virtual pages).
function rangeFor(layer: HTMLElement, n: Note) {
  const text = compact(layer.textContent ?? "");
  const needle = compact(n.quote);
  let start = n.offset;
  if (!text.startsWith(needle, start)) {
    const match = locate(n, new Map([[n.page, text]]));
    if (!match) return;
    start = match.offset;
  }
  const walker = document.createTreeWalker(layer, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  let index = 0;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const str = node.textContent ?? "";
    for (let i = 0; i < str.length; i++) {
      if (!compact(str[i])) continue;
      if (index === start) range.setStart(node, i);
      if (++index === start + needle.length) {
        range.setEnd(node, i + 1);
        return range;
      }
    }
  }
}

export function Highlights({
  doc,
  frame,
  viewer,
}: {
  doc: Doc;
  frame: RefObject<HTMLDivElement | null>;
  viewer: RefObject<PDFViewer | null>;
}) {
  const { list } = useNotes();
  const open = useContext(OpenNotes);
  const [selection, set] = useState<ReturnType<typeof selectionNote>>();
  const [error, fail] = useState(false);
  useEffect(() => {
    const root = frame.current!;
    let timer = 0;
    function update() {
      clearTimeout(timer);
      timer = window.setTimeout(
        () =>
          set(
            viewer.current
              ? selectionNote(doc, root, viewer.current)
              : undefined,
          ),
        100,
      );
    }
    const hide = () => set(undefined);
    document.addEventListener("selectionchange", update);
    root.addEventListener("scroll", hide);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("selectionchange", update);
      root.removeEventListener("scroll", hide);
    };
  }, [doc]);
  useEffect(() => {
    const root = frame.current!;
    const notes = list.filter(
      (n) => n.id === doc.id && n.quote && !detached(n),
    );
    if (!notes.length) return;
    let scheduled = 0;
    const marks = new Map<HTMLElement, Note>();
    function clear() {
      marks.forEach((_, el) => el.remove());
      marks.clear();
    }
    function paint() {
      scheduled = 0;
      clear();
      for (const n of notes) {
        const layer = root.querySelector<HTMLElement>(
          '[data-page-number="' + n.page + '"] .textLayer',
        );
        if (!layer) continue;
        const range = rangeFor(layer, n);
        if (!range) continue;
        const box = layer.getBoundingClientRect();
        if (!box.width || !box.height) continue;
        const overlay = document.createElement("div");
        overlay.className = "noteInk " + n.color;
        for (const rect of range.getClientRects()) {
          if (!rect.width || !rect.height) continue;
          const line = document.createElement("i");
          Object.assign(line.style, {
            left: (100 * (rect.left - box.left)) / box.width + "%",
            top: (100 * (rect.top - box.top)) / box.height + "%",
            width: (100 * rect.width) / box.width + "%",
            height: (100 * rect.height) / box.height + "%",
          });
          overlay.append(line);
        }
        layer.parentElement!.append(overlay);
        marks.set(overlay, n);
        focusMark(n, overlay);
      }
    }
    function schedule() {
      if (!scheduled) scheduled = requestAnimationFrame(paint);
    }
    const bus = viewer.current!.eventBus;
    bus.on("textlayerrendered", schedule);
    bus.on("updatetextlayermatches", schedule);
    window.addEventListener("notes-focus", schedule);
    function edit(e: MouseEvent) {
      if (!getSelection()?.isCollapsed || (e.target as Element).closest("a"))
        return;
      for (const [el, n] of marks) {
        for (const child of el.children) {
          const r = child.getBoundingClientRect();
          if (
            e.clientX >= r.left &&
            e.clientX <= r.right &&
            e.clientY >= r.top &&
            e.clientY <= r.bottom
          ) {
            open(n, n);
            return;
          }
        }
      }
    }
    root.addEventListener("click", edit);
    schedule();
    return () => {
      bus.off("textlayerrendered", schedule);
      bus.off("updatetextlayermatches", schedule);
      window.removeEventListener("notes-focus", schedule);
      cancelAnimationFrame(scheduled);
      clear();
      root.removeEventListener("click", edit);
    };
  }, [doc, list, open]);
  if (!selection) return null;
  const { note, rect } = selection;
  const left = Math.max(
    138,
    Math.min(innerWidth - 138, rect.left + rect.width / 2),
  );
  const top =
    rect.top > 72 ? rect.top - 60 : Math.min(innerHeight - 62, rect.bottom + 8);
  function done() {
    set(undefined);
    getSelection()?.removeAllRanges();
    fail(false);
  }
  return (
    <div
      class="noteTools"
      style={{ left, top }}
      onMouseDown={(e) => e.preventDefault()}
    >
      {Object.entries(colors).map(([color, label]) => (
        <button
          aria-label={"Выделить — " + label}
          title={label}
          onClick={() => {
            try {
              write({
                ...note,
                color: color as Note["color"],
                updated: Date.now(),
              });
              done();
            } catch {
              fail(true);
            }
          }}
        >
          <i class={"swatch " + color} />
        </button>
      ))}
      <button
        onClick={() => {
          open(note, note);
          done();
        }}
      >
        Заметка
      </button>
      {error && (
        <small role="alert">
          Не удалось сохранить. Проверьте свободное место.
        </small>
      )}
    </div>
  );
}
