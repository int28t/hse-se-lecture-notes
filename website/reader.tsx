import { Solutions } from "./solutions";
import { OpenNotes } from "./notes";
import { Highlights } from "./highlights";
import { tg } from "./telegram";
import { Related } from "./related";
import {
  useContext,
  useLayoutEffect,
  useEffect,
  useRef,
  useState,
} from "preact/hooks";
import {
  ArrowLeft,
  NotebookPen,
  SunMoon,
  Search,
  Bookmark,
  Link,
  Download,
  Menu,
  Minus,
  Plus,
  ChevronUp,
  ChevronDown,
  X,
  Maximize,
  Minimize,
  Check,
} from "lucide";
import {
  Button,
  Icon,
  subject,
  pdf,
  read,
  remember,
  prefs,
  save,
  toggle,
  marked,
  topic,
  type Doc,
  type Position,
} from "./library";
import type { PDFViewer, EventBus } from "pdfjs-dist/web/pdf_viewer.mjs";
import worker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import "pdfjs-dist/web/pdf_viewer.css";

export function Reader({
  doc,
  page,
  y,
  update,
  chooseTheme,
  ticket,
}: {
  doc: Doc;
  page: number;
  y?: number;
  update: () => void;
  chooseTheme: () => void;
  ticket?: number;
}) {
  const openNotes = useContext(OpenNotes);
  const frame = useRef<HTMLDivElement>(null);
  const viewer = useRef<PDFViewer | null>(null),
    bus = useRef<EventBus | null>(null);
  const [pos, setPos] = useState<Position>({ id: doc.id, page, y });
  const [scale, setScale] = useState(100),
    [ready, setReady] = useState(false),
    [error, setError] = useState(false);
  const [toc, showToc] = useState(!ticket && innerWidth > 850),
    [focus, setFocus] = useState(false);
  const [finding, showFind] = useState(false),
    [count, setCount] = useState("");
  const [copied, setCopied] = useState(false);
  const [related, showRelated] = useState(false);
  const current = topic(doc, pos.page, pos.y);
  const active = useRef<HTMLButtonElement>(null);
  const fit = () => {
    if (viewer.current)
      viewer.current.currentScaleValue =
        innerWidth <= 850 ? "page-width" : "auto";
  };
  function jump(n: number, top?: number | null) {
    if (!viewer.current) return;
    viewer.current.scrollPageIntoView({
      pageNumber: n,
      destArray:
        top != null ? [null, { name: "XYZ" }, 0, top, null] : undefined,
    });
    if (innerWidth <= 850) showToc(false);
  }
  useEffect(() => {
    if (ticket) {
      if (ready) jump(page, y);
      return;
    }
    const navigate = () => {
      const [, mode, id, n, top] = location.hash.split("/");
      if (
        mode === "read" &&
        id === doc.id &&
        Number.isInteger(+n) &&
        +n > 0 &&
        +n <= doc.pages
      )
        jump(+n, top && Number.isFinite(+top) ? +top : undefined);
    };
    if (ready) navigate();
    addEventListener("hashchange", navigate);
    return () => removeEventListener("hashchange", navigate);
  }, [ready]);
  useEffect(() => {
    active.current?.scrollIntoView({ block: "nearest" });
  }, [current, toc, focus, related]);
  useLayoutEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    const container = frame.current!;
    let task: import("pdfjs-dist").PDFDocumentLoadingTask | undefined;
    let resize: ResizeObserver | undefined;
    let last: Position | undefined,
      timer: number,
      pending = false;
    async function start() {
      const core = await import("pdfjs-dist");
      core.GlobalWorkerOptions.workerSrc = worker;
      const {
        PDFViewer,
        PDFLinkService,
        EventBus,
        PDFFindController,
        LinkTarget,
      } = await import("pdfjs-dist/web/pdf_viewer.mjs");
      if (signal.aborted) return;
      const eventBus = (bus.current = new EventBus());
      const linkService = new PDFLinkService({
        eventBus,
        externalLinkTarget: LinkTarget.BLANK,
        ignoreDestinationZoom: true,
      });
      const findController = new PDFFindController({ eventBus, linkService });
      const options = {
        container,
        eventBus,
        linkService,
        findController,
        abortSignal: signal,
        removePageBorders: true,
      };
      const view = (viewer.current = new PDFViewer(options));
      linkService.setViewer(view);
      eventBus.on("scalechanging", ({ scale }: { scale: number }) =>
        setScale(Math.round(scale * 100)),
      );
      eventBus.on("pagesinit", () => {
        fit();
        setReady(true);
        prefs.seen[doc.id] = doc.version;
        save();
        resize = new ResizeObserver(() => {
          if (["auto", "page-width"].includes(view.currentScaleValue)) fit();
          view.update();
        });
        resize.observe(container);
      });
      eventBus.on(
        "updateviewarea",
        ({
          location: l,
        }: {
          location: { pageNumber: number; top: number };
        }) => {
          if (signal.aborted) return;
          // On phones the next sheet can occupy more space than the
          // paragraph at the top. Anchor links to the first visible sheet.
          const atEnd =
            container.scrollTop + container.clientHeight >=
            container.scrollHeight - 1;
          const n = atEnd ? doc.pages : l.pageNumber;
          last = {
            id: doc.id,
            page: n,
            y: l.pageNumber === n ? Math.round(l.top) : undefined,
          };
          setPos(last);
          if (ticket) return;
          clearTimeout(timer);
          pending = true;
          timer = window.setTimeout(() => {
            if (!last || !location.hash.startsWith("#/read/" + doc.id + "/"))
              return;
            pending = false;
            remember(last);
            history.replaceState(null, "", read(last));
          }, 160);
        },
      );
      const matches = ({
        matchesCount: m,
      }: {
        matchesCount: { total: number; current: number };
      }) => setCount(m.total ? m.current + " / " + m.total : "Нет совпадений");
      eventBus.on("updatefindmatchescount", matches);
      eventBus.on("updatefindcontrolstate", matches);
      eventBus.on("pagerendered", ({ error }: { error?: Error }) => {
        if (error) setError(true);
      });
      // The worker is served under assets/, one level below the site root.
      const asset = (path: string) => new URL(path, document.baseURI).href;
      task = core.getDocument({
        url: pdf(doc),
        disableAutoFetch: true,
        cMapUrl: asset("cmaps/"),
        standardFontDataUrl: asset("standard_fonts/"),
        wasmUrl: asset("wasm/"),
        iccUrl: asset("iccs/"),
      });
      const pdfDoc = await task.promise;
      if (signal.aborted) return;
      linkService.setDocument(pdfDoc);
      view.setDocument(pdfDoc);
    }
    start().catch((e) => {
      if (!signal.aborted) {
        console.error(e);
        setError(true);
      }
    });
    addEventListener(
      "keydown",
      (e) => {
        if (document.querySelector("dialog[open]")) return;
        if (e.key === "Escape") {
          showFind(false);
          setFocus(false);
          if (innerWidth <= 850) showToc(false);
        }
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "f") {
          e.preventDefault();
          setFocus(false);
          showFind(true);
        }
      },
      { signal },
    );
    return () => {
      controller.abort();
      resize?.disconnect();
      clearTimeout(timer);
      if (last && pending && !ticket) remember(last);
      viewer.current?.setDocument(null);
      void task?.destroy();
    };
  }, [doc.id]);
  const query = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (finding) query.current?.focus();
    else bus.current?.dispatch("findbarclose", {});
  }, [finding]);
  function find(again = false, prev = false) {
    const value = query.current?.value || "";
    setCount("");
    bus.current?.dispatch("find", {
      type: again ? "again" : "",
      query: value,
      highlightAll: true,
      findPrevious: prev,
      caseSensitive: false,
      entireWord: false,
      matchDiacritics: false,
    });
  }
  const s = subject(doc.subject);
  useEffect(() => {
    const back = (e: Event) => {
      if (finding) showFind(false);
      else if (focus) setFocus(false);
      else if (toc && related) showRelated(false);
      else if (toc && innerWidth <= 850) showToc(false);
      else return;
      e.preventDefault();
    };
    addEventListener("notes-back", back);
    return () => removeEventListener("notes-back", back);
  }, [finding, focus, toc, related]);
  async function share() {
    const url = tg
      ? "https://t.me/hse_se_notes_bot?startapp=" +
        pos.id +
        "_" +
        pos.page +
        (pos.y == null ? "" : "_" + Math.round(pos.y))
      : new URL(read(pos), document.baseURI).href;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      prompt("Ссылка на страницу", url);
    }
  }
  const chapters = doc.outline.length
    ? doc.outline
    : Array.from({ length: doc.pages }, (_, i) => ({
        page: i + 1,
        title: "Страница " + (i + 1),
        depth: 0,
        y: null,
      }));
  return (
    <div class={"reader " + (focus ? "focus" : "")}>
      <header class="readerTop">
        <a
          class="icon"
          aria-label={ticket ? "К вопросам" : "К предмету"}
          href={ticket ? "#/study/" + doc.id : "#/subject/" + s.id}
        >
          <Icon icon={ArrowLeft} />
        </a>
        <strong>{ticket ? "Вопрос " + ticket : s.name}</strong>
        <span> / &nbsp; {doc.title}</span>
        <div class="spacer" />
        <Button
          label="Мои заметки"
          icon={NotebookPen}
          onClick={() => openNotes(pos)}
        />
        <Button label="Тема чтения" icon={SunMoon} onClick={chooseTheme} />
        <Button
          label="Найти в документе"
          icon={Search}
          onClick={() => showFind(!finding)}
        />
        <Button
          label={marked(pos) ? "Убрать закладку" : "Добавить закладку"}
          icon={Bookmark}
          active={marked(pos)}
          onClick={() => {
            toggle(pos);
            update();
          }}
        />
        <Button
          label={copied ? "Скопировано" : "Скопировать ссылку"}
          icon={copied ? Check : Link}
          onClick={share}
        />
        <a
          class="icon"
          href={pdf(doc)}
          download
          aria-label="Скачать PDF"
          title="Скачать PDF"
        >
          <Icon icon={Download} />
        </a>
      </header>
      <div class="reading">
        {toc && !focus && (
          <>
            <button
              class="veil"
              aria-label="Закрыть панель"
              onClick={() => showToc(false)}
            />
            <aside class="outline">
              <div class="bar">
                <h2>{related && current ? "По теме" : "Оглавление"}</h2>
                <Button
                  label="Скрыть оглавление"
                  icon={X}
                  onClick={() => showToc(false)}
                />
              </div>
              {current && !ticket && (
                <button
                  class="relatedToggle"
                  onClick={() => showRelated(!related)}
                >
                  {related ? "К оглавлению" : "По теме в других конспектах"}
                </button>
              )}
              {related && current ? (
                <Related doc={doc} current={current} />
              ) : (
                chapters.map((t) => {
                  const on = current
                    ? t === current
                    : !doc.outline.length && pos.page === t.page;
                  return (
                    <button
                      ref={on ? active : undefined}
                      aria-current={on ? "location" : undefined}
                      style={{ paddingLeft: 10 + 12 * t.depth }}
                      onClick={() => jump(t.page, t.y)}
                    >
                      {t.title}
                      <small>{t.page}</small>
                    </button>
                  );
                })
              )}
            </aside>
          </>
        )}
        <div class="canvasArea">
          <div class="toolbar">
            <Button
              icon={Menu}
              label="Оглавление"
              onClick={() => showToc(!toc)}
            />
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const input = e.currentTarget.querySelector("input")!;
                jump(Number(input.value));
                input.blur();
              }}
            >
              <input
                aria-label="Номер страницы"
                type="number"
                min="1"
                max={doc.pages}
                required
                value={pos.page}
                onFocus={(e) => e.currentTarget.select()}
                onBlur={(e) => (e.currentTarget.value = String(pos.page))}
              />{" "}
              / {doc.pages}
            </form>
            <Button
              label="Уменьшить"
              icon={Minus}
              onClick={() => viewer.current?.decreaseScale()}
            />
            <button title="Сбросить масштаб" onClick={fit}>
              {scale}%
            </button>
            <Button
              label="Увеличить"
              icon={Plus}
              onClick={() => viewer.current?.increaseScale()}
            />
            <Button
              label={focus ? "Показать панели" : "Скрыть панели"}
              icon={focus ? Minimize : Maximize}
              onClick={() => {
                showFind(false);
                setFocus(!focus);
              }}
            />
          </div>
          <Solutions doc={doc} pos={pos} frame={frame} focus={focus} />
          {finding && (
            <div class="find">
              <input
                ref={query}
                type="search"
                placeholder="Найти в документе"
                aria-label="Поиск в PDF"
                onInput={() => find()}
                onKeyDown={(e) => {
                  if (e.key === "Enter") find(true, e.shiftKey);
                }}
              />
              <small>{count}</small>
              <Button
                label="Предыдущее"
                icon={ChevronUp}
                onClick={() => find(true, true)}
              />
              <Button
                label="Следующее"
                icon={ChevronDown}
                onClick={() => find(true)}
              />
              <Button
                label="Закрыть поиск"
                icon={X}
                onClick={() => showFind(false)}
              />
            </div>
          )}
          <div class="stage">
            <div class="viewport" ref={frame} tabIndex={0}>
              <div class="pdfViewer" />
            </div>
            {ready && <Highlights doc={doc} frame={frame} viewer={viewer} />}
            {(!ready || error) && (
              <p class="status">
                {error ? "Не удалось показать документ. " : "Загрузка… "}
                <a href={pdf(doc)}>Открыть PDF</a>
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
