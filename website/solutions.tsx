import { useLayoutEffect, useState } from "preact/hooks";
import type { RefObject } from "preact";
import { Eye, EyeOff, RotateCcw } from "lucide";
import {
  Icon,
  docById,
  prefs,
  read,
  save,
  topic,
  type Doc,
  type Position,
} from "./library";

let returnTo: Position | undefined;

function sheetFor(doc: Doc, pos: Position) {
  if (doc.id !== "tv-seminars") return;
  const section = topic(doc, pos.page, pos.y)?.title.match(/^\d+/)?.[0];
  return section ? docById("tv-sheet-" + section) : undefined;
}

// PDF.js owns the page nodes. It removes their children when zooming or
// recycling offscreen canvases, so restore covers before the next paint.
function coverPages(
  root: HTMLElement,
  doc: Doc,
  opened: Set<number>,
  reveal: (i: number) => void,
) {
  const covers: { page: number; cover: HTMLElement }[] = [];
  doc.solutions.forEach(({ title, parts }, index) => {
    if (opened.has(index)) return;
    for (const part of parts) {
      const button = document.createElement("button");
      const cover = document.createElement("div");
      cover.className = "solutionCover";
      cover.style.top = 100 * part.top + "%";
      cover.style.bottom = 100 * part.bottom + "%";
      button.setAttribute("aria-label", "Показать решение — " + title);
      button.textContent = "Показать решение";
      if (doc.id === "tv-seminars") {
        const heading = doc.outline.find((t) => t.title === title);
        const seminar = title.split(".")[0];
        const sheet = docById("tv-sheet-" + seminar);
        if (heading && sheet) {
          const link = document.createElement("a");
          link.href = read({ id: sheet.id, page: 1 });
          link.textContent = "Условия семинара " + seminar;
          link.onclick = () => {
            returnTo = {
              id: doc.id,
              page: heading.page,
              y: heading.y ?? undefined,
            };
          };
          cover.append(link);
        }
      }
      cover.append(button);
      button.onclick = (e) => {
        e.stopPropagation();
        reveal(index);
      };
      covers.push({ page: part.page, cover });
    }
  });
  const attach = () => {
    for (const { page, cover } of covers) {
      if (!cover.isConnected)
        root.querySelector('[data-page-number="' + page + '"]')?.append(cover);
    }
  };
  const observer = new MutationObserver(attach);
  observer.observe(root, { childList: true, subtree: true });
  attach();
  return () => {
    observer.disconnect();
    for (const { cover } of covers) cover.remove();
  };
}

export function Solutions({
  doc,
  pos,
  frame,
  focus,
}: {
  doc: Doc;
  pos: Position;
  frame: RefObject<HTMLDivElement | null>;
  focus: boolean;
}) {
  const [origin] = useState(returnTo);
  useLayoutEffect(() => {
    returnTo = undefined;
  }, []);
  const [hidden, setHidden] = useState(!!prefs.hideSolutions[doc.id]);
  const [opened, setOpened] = useState(new Set<number>());
  useLayoutEffect(() => {
    if (hidden && doc.solutions.length && frame.current)
      return coverPages(frame.current, doc, opened, (i) =>
        setOpened((old) => new Set(old).add(i)),
      );
  }, [hidden, doc, opened]);
  if (focus) return null;
  const sheet = sheetFor(doc, pos);
  if (!doc.solutions.length) {
    const seminar = doc.id.match(/^tv-sheet-(\d+)$/)?.[1];
    const answers = docById("tv-seminars");
    if (!seminar || !answers) return null;
    const section = answers.outline.find(
      (t) => t.depth === 0 && t.title.startsWith(seminar + " "),
    );
    if (!section) return null;
    const last = origin ?? prefs.recent.find((p) => p.id === answers.id);
    const dest =
      last && sheetFor(answers, last) === doc
        ? last
        : { id: answers.id, page: section.page, y: section.y ?? undefined };
    return (
      <div class="solutionBar">
        <a href={read(dest)}>К решениям семинара {seminar}</a>
      </div>
    );
  }
  return (
    <div class="solutionBar">
      <button
        onClick={() => {
          prefs.hideSolutions[doc.id] = !hidden;
          save();
          setHidden(!hidden);
          setOpened(new Set());
        }}
      >
        <Icon icon={hidden ? Eye : EyeOff} />
        {hidden ? "Показать все" : "Скрыть решения"}
      </button>
      {hidden && opened.size > 0 && (
        <button
          title="Скрыть открытые решения"
          aria-label="Скрыть открытые решения"
          onClick={() => setOpened(new Set())}
        >
          <Icon icon={RotateCcw} />
        </button>
      )}
      {sheet && !hidden && (
        <a href={read({ id: sheet.id, page: 1 })}>
          Условия · № {sheet.id.split("-").pop()}
        </a>
      )}
    </div>
  );
}
