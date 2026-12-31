import { OpenNotes, type Note } from "./notes";
import { Notebook } from "./notebook";
import { tg, launch, backButton } from "./telegram";
import { startSync, legacy, importLegacy } from "./cloud";
import { Offline } from "./offline";
import { render } from "preact";
import {
  useMemo,
  useCallback,
  useLayoutEffect,
  useEffect,
  useRef,
  useState,
} from "preact/hooks";
import {
  Bookmark,
  Search,
  Menu,
  ChevronDown,
  ChevronRight,
  FileText,
  Layers,
  Moon,
  BookOpen,
  SunMoon,
  Sun,
  X,
  History,
  Clock,
  HardDrive,
  NotebookPen,
} from "lucide";
import { Art } from "./art";
import {
  subject,
  subjects,
  docById,
  docs,
  read,
  Button,
  Icon,
  prefs,
  save,
  marked,
  toggle,
  topic,
  repo,
  type Doc,
  type Position,
} from "./library";
import { search, loadText, snippet } from "./search";
import { Study, questions } from "./study";
import { Reader } from "./reader";
import "@fontsource/pt-serif/cyrillic-400.css";
import "@fontsource/pt-serif/latin-400.css";
import "@fontsource/pt-sans/cyrillic-400.css";
import "@fontsource/pt-sans/latin-400.css";
import "@fontsource/pt-sans/cyrillic-700.css";
import "@fontsource/pt-sans/latin-700.css";
import "./style.css";

const panels = {
  notes: "Мои заметки",
  offline: "Без интернета",
  news: "Что нового",
  theme: "Тема чтения",
  courses: "Предметы",
  find: "Поиск по всем предметам",
  marks: "Закладки",
  recent: "История чтения",
};
type Panel = keyof typeof panels;
function Courses({ id, close }: { id: string; close?: () => void }) {
  return (
    <nav>
      {[...new Set(subjects.map((s) => s.year))]
        .sort((a, b) => b - a)
        .map((y) => (
          <section key={y}>
            <h3>{y} курс</h3>
            {subjects
              .filter((s) => s.year === y)
              .map((s) => (
                <a
                  href={"#/subject/" + s.id}
                  aria-current={s.id === id ? "page" : undefined}
                  onClick={close}
                >
                  {s.name}
                </a>
              ))}
          </section>
        ))}
    </nav>
  );
}
function SearchResults() {
  const [q, set] = useState("");
  const [course, setCourse] = useState("");
  const [group, setGroup] = useState("");
  const [limit, more] = useState(30);
  const [body, loaded] = useState<Awaited<ReturnType<typeof loadText>>>();
  const [failed, fail] = useState(false);
  const results = useRef<HTMLDivElement>(null);
  useEffect(() => {
    loadText()
      .then(loaded)
      .catch(() => fail(true));
  }, []);
  useLayoutEffect(() => {
    more(30);
    results.current?.scrollTo(0, 0);
  }, [q, course, group]);
  const { hits, words, suggestion } = useMemo(
    () => search(q, body ?? [], course, group),
    [q, body, course, group],
  );
  const highlight = (text: string, clip = false) =>
    snippet(text, words, clip).map((part, i) =>
      i % 2 ? <mark>{part}</mark> : part,
    );
  const groups = [
    ...new Set(
      docs.filter((d) => !course || d.subject === course).map((d) => d.group),
    ),
  ];
  return (
    <>
      <input
        class="query"
        type="search"
        maxLength={180}
        autofocus
        placeholder="Название, тема или фраза из PDF"
        aria-label="Запрос"
        value={q}
        onInput={(e) => set(e.currentTarget.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.isComposing)
            results.current?.querySelector("a")?.click();
        }}
      />
      <div class="filters">
        <select
          aria-label="Предмет"
          value={course}
          onChange={(e) => {
            setCourse(e.currentTarget.value);
            setGroup("");
          }}
        >
          <option value="">Все предметы</option>
          {subjects.map((s) => (
            <option value={s.id}>{s.name}</option>
          ))}
        </select>
        <select
          aria-label="Раздел"
          value={group}
          onChange={(e) => setGroup(e.currentTarget.value)}
        >
          <option value="">Все разделы</option>
          {groups.map((g) => (
            <option>{g}</option>
          ))}
        </select>
      </div>
      <div class="results" ref={results}>
        {failed ? (
          <p role="status">
            Поиск по тексту недоступен. Ищем по названиям и оглавлениям.
          </p>
        ) : (
          !body && <p role="status">Загружаем индекс PDF…</p>
        )}
        {!q.trim() ? (
          <p>Например, «Байес», «ЦПТ» или «нормальное распределение»</p>
        ) : hits.length ? (
          <>
            {hits.slice(0, limit).map((t) => (
              <div class="hit">
                <a href={read({ ...t, id: t.d.id })}>
                  {highlight(t.label)}
                  <small>
                    {subject(t.d.subject).name} ·{" "}
                    {t.label === t.d.title ? t.d.group : t.d.title} · стр.{" "}
                    {t.page}
                  </small>
                  {t.text && (
                    <span class="excerpt">{highlight(t.text, true)}</span>
                  )}
                </a>
                {t.alternate && (
                  <a
                    class="edition"
                    href={read({ ...t.alternate, id: t.alternate.d.id })}
                  >
                    {t.alternate.d.title} · стр. {t.alternate.page}
                  </a>
                )}
              </div>
            ))}
            {hits.length > limit && (
              <button class="more" onClick={() => more(limit + 30)}>
                Показать ещё · {hits.length - limit}
              </button>
            )}
          </>
        ) : (
          (body || failed) && (
            <p>
              Совпадений нет.{" "}
              {suggestion && (
                <button class="more" onClick={() => set(suggestion)}>
                  Искать «{suggestion}»
                </button>
              )}
            </p>
          )
        )}
      </div>
    </>
  );
}
const themes = [
  ["light", "Светлая", Sun],
  ["paper", "Бумага", BookOpen],
  ["dark", "Ночная", Moon],
] as const;
const latest = docs
  .filter((d) => d.changed)
  .sort((a, b) => b.changed - a.changed)
  .slice(0, 12);
function unread(d: Doc) {
  return prefs.seen[d.id] !== d.version && latest.includes(d);
}
function NewDot({ doc }: { doc: Doc }) {
  return unread(doc) ? (
    <i class="newDot" aria-label="Новая версия" title="Новая версия" />
  ) : null;
}
function News() {
  const date = new Intl.DateTimeFormat("ru", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Europe/Moscow",
  });
  return (
    <div class="results">
      {latest.map((d) => (
        <a href={read({ id: d.id, page: 1 })}>
          <small>
            {date.format(d.changed * 1000)} ·{" "}
            {d.added ? "Добавлено" : "Обновлено"}
          </small>
          {d.title}
          <NewDot doc={d} />
          <small>
            {subject(d.subject).name} · {d.group}
          </small>
        </a>
      ))}
    </div>
  );
}
const scrollPositions = new Map<string, number>();
const openGroups = new Set<string>();
history.scrollRestoration = "manual";
function Catalog({
  id,
  open,
  update,
}: {
  id: string;
  open: (p: Panel) => void;
  update: () => void;
}) {
  const s = subject(id),
    materials = docs.filter((d) => d.subject === s.id);
  useLayoutEffect(() => {
    const restore = () => scrollTo(0, scrollPositions.get(s.id) ?? 0);
    restore();
    const track = () => scrollPositions.set(s.id, scrollY);
    addEventListener("scroll", track);
    return () => removeEventListener("scroll", track);
  }, [s.id]);
  const last = prefs.recent.find((p) => materials.some((d) => d.id === p.id));
  const d = last && docById(last.id);
  function row(doc: Doc) {
    const pos = { id: doc.id, page: 1 };
    return (
      <div key={doc.id}>
        <div class="row">
          <a href={read(pos)}>
            <Icon icon={FileText} />
            <span>
              {doc.title}
              <NewDot doc={doc} />
            </span>
            <small>{doc.pages} стр.</small>
          </a>
          <Button
            icon={Bookmark}
            label={
              (marked(pos) ? "Убрать из закладок" : "В закладки") +
              " — " +
              doc.title
            }
            active={marked(pos)}
            onClick={() => {
              toggle(pos);
              update();
            }}
          />
        </div>
        {questions(doc).length > 0 && (
          <a class="prepare" href={"#/study/" + doc.id}>
            <Icon icon={BookOpen} />
            Готовиться к коллоквиуму
          </a>
        )}
      </div>
    );
  }
  return (
    <>
      <header class="top">
        <div class="wrap">
          <a class="brand" href="#/subject/tv">
            <Icon icon={Layers} />
            Конспекты
          </a>
          <span class="school">ПИ ФКН ВШЭ</span>
          <div class="spacer" />
          <button aria-label="Поиск" onClick={() => open("find")}>
            <Icon icon={Search} />
            <span>Поиск</span>
          </button>
          <button aria-label="Закладки" onClick={() => open("marks")}>
            <Icon icon={Bookmark} />
            <span>Закладки</span>
          </button>
          <Button
            label="История чтения"
            icon={History}
            onClick={() => open("recent")}
          />
          <Button
            label="Тема чтения"
            icon={SunMoon}
            onClick={() => open("theme")}
          />
        </div>
      </header>
      <main class="wrap catalog">
        <aside>
          <Courses id={s.id} />
        </aside>
        <article>
          <button class="mobile" onClick={() => open("courses")}>
            <Icon icon={Menu} />
            Предметы / {s.year} курс
          </button>
          <div class="heading">
            <h1>{s.title}</h1>
            <Art id={s.id} />
          </div>
          <div class="catalogTools">
            <button onClick={() => open("news")}>
              <Icon icon={Clock} />
              Что нового{latest.some(unread) && <i class="newDot" />}
            </button>
            <button onClick={() => open("notes")}>
              <Icon icon={NotebookPen} />
              Заметки
            </button>
            <button onClick={() => open("offline")}>
              <Icon icon={HardDrive} />
              Офлайн
            </button>
          </div>
          {last && d && (
            <a href={read(last)} class="resume">
              <Icon icon={Bookmark} />
              <span>
                <small>Продолжить чтение</small>
                {topic(d, last.page, last.y)?.title || d.title}
              </span>
              <small>
                {last.page} из {d.pages}
              </small>
              <Icon icon={ChevronRight} />
            </a>
          )}
          {[...new Set(materials.map((d) => d.group))].map((group) => {
            const items = materials.filter((d) => d.group === group);
            return (
              <section key={group}>
                <h2>{group}</h2>
                {items.filter((d) => !d.bundle).map(row)}
                {[...new Set(items.map((d) => d.bundle).filter(Boolean))].map(
                  (bundle) => {
                    const bundleDocs = items.filter((d) => d.bundle === bundle);
                    return (
                      <details
                        key={bundle}
                        open={openGroups.has(bundle)}
                        onToggle={(e) => {
                          if (e.currentTarget.open) openGroups.add(bundle);
                          else openGroups.delete(bundle);
                        }}
                      >
                        <summary>
                          <Icon icon={ChevronDown} />
                          {bundle}
                          <small>{bundleDocs.length} PDF</small>
                        </summary>
                        {bundleDocs.map(row)}
                      </details>
                    );
                  },
                )}
              </section>
            );
          })}
          <footer>
            <a href={repo + "/tree/main/" + encodeURI(s.folder)}>Исходники</a>
            <a href={repo}>GitHub</a>
            <a href="https://t.me/hse_se_lecture_notes">Telegram</a>
          </footer>
        </article>
      </main>
    </>
  );
}
function App() {
  const [offerImport, offer] = useState(!!legacy);
  const [hash, setHash] = useState(location.hash);
  const [panel, open] = useState<Panel | null>(null);
  const [noteArgs, configure] = useState<{ pos?: Position; initial?: Note }>(
    {},
  );
  const openNotes = useCallback((pos?: Position, initial?: Note) => {
    configure({ pos, initial });
    open("notes");
  }, []);
  const [rev, bump] = useState(0),
    update = () => bump(rev + 1);
  const dialog = useRef<HTMLDialogElement>(null);
  const [, mode, id, p, y] = hash.split("/");
  const candidate = docById(id);
  const study =
    mode === "study" && candidate && questions(candidate).length > 0;
  const doc = mode === "read" || study ? candidate : undefined;
  const s = subject(doc?.subject ?? (mode === "subject" ? id : prefs.course));
  useEffect(() => {
    const change = () => bump((n) => n + 1);
    tg?.onEvent("themeChanged", change);
    tg?.ready();
    const stop = startSync(change);
    return () => {
      stop?.();
      tg?.offEvent("themeChanged", change);
    };
  }, []);
  useEffect(
    () =>
      backButton(
        panel || doc
          ? () => {
              if (panel) {
                open(null);
                return;
              }
              if (!dispatchEvent(new Event("notes-back", { cancelable: true })))
                return;
              location.hash =
                study && p ? "#/study/" + id : "#/subject/" + s.id;
            }
          : undefined,
      ),
    [panel, doc, hash],
  );
  useEffect(() => {
    const route = () => {
      open(null);
      setHash(location.hash);
      bump((n) => n + 1);
    };
    const shortcut = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        open("find");
      }
    };
    addEventListener("hashchange", route);
    addEventListener("keydown", shortcut);
    return () => {
      removeEventListener("hashchange", route);
      removeEventListener("keydown", shortcut);
    };
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme =
      tg && prefs.followTelegram !== false ? tg.colorScheme : prefs.theme;
    prefs.course = s.id;
    save();
    document.title =
      (doc ? doc.title + " — " : "") + s.name + " — Конспекты ПИ ФКН ВШЭ";
  }, [s, doc, rev]);
  useEffect(() => {
    if (panel) {
      dialog.current?.showModal();
      dialog.current?.querySelector("input")?.focus();
    } else dialog.current?.close();
  }, [panel]);
  return (
    <>
      <OpenNotes.Provider value={openNotes}>
        {study && doc ? (
          <Study
            key={doc.id}
            doc={doc}
            number={Number(p) || 0}
            update={update}
            chooseTheme={() => open("theme")}
          />
        ) : doc ? (
          <Reader
            key={doc.id}
            chooseTheme={() => open("theme")}
            doc={doc}
            page={Math.max(1, Math.min(doc.pages, Math.floor(Number(p)) || 1))}
            y={y && Number.isFinite(+y) ? Number(y) : undefined}
            update={update}
          />
        ) : (
          <Catalog id={s.id} key={s.id} open={open} update={update} />
        )}
      </OpenNotes.Provider>
      <dialog
        ref={dialog}
        aria-label={panel ? panels[panel] : ""}
        onCancel={() => open(null)}
        onClick={(e) => {
          if (e.target === dialog.current || (e.target as Element).closest("a"))
            open(null);
        }}
      >
        {panel && (
          <div class="modal">
            <div class="bar">
              <h2>{panels[panel]}</h2>
              <Button label="Закрыть" icon={X} onClick={() => open(null)} />
            </div>
            {panel === "notes" ? (
              <Notebook {...(doc ? noteArgs : {})} close={() => open(null)} />
            ) : panel === "offline" ? (
              <Offline course={s.id} />
            ) : panel === "news" ? (
              <News />
            ) : panel === "theme" ? (
              <>
                {tg && (
                  <label class="tgTheme">
                    <input
                      type="checkbox"
                      checked={prefs.followTelegram !== false}
                      onChange={(e) => {
                        prefs.followTelegram = e.currentTarget.checked;
                        save();
                        update();
                      }}
                    />
                    Как в Telegram
                  </label>
                )}
                <div class="themes">
                  {themes.map(([value, label, icon]) => (
                    <button
                      data-theme={value}
                      aria-pressed={
                        (!tg || prefs.followTelegram === false) &&
                        prefs.theme === value
                      }
                      onClick={() => {
                        if (tg) prefs.followTelegram = false;
                        prefs.theme = value;
                        save();
                        update();
                        open(null);
                      }}
                    >
                      <Icon icon={icon} />
                      {label}
                    </button>
                  ))}
                </div>
              </>
            ) : panel === "courses" ? (
              <Courses id={s.id} />
            ) : panel === "find" ? (
              <SearchResults />
            ) : (
              <div class="results">
                {panel === "marks" && offerImport && (
                  <section class="legacy">
                    <small>
                      На устройстве есть прежние закладки, история или оценки.
                      Перенести их в облако этого аккаунта Telegram?
                    </small>
                    <button
                      class="more"
                      onClick={() => {
                        importLegacy();
                        offer(false);
                        update();
                      }}
                    >
                      Перенести в Telegram
                    </button>
                  </section>
                )}
                {(panel === "marks" ? prefs.marks : prefs.recent).map((pos) => {
                  const d = docById(pos.id);
                  return (
                    d && (
                      <div class="saved">
                        <a href={read(pos)}>
                          {d.title}
                          <small>
                            {subject(d.subject).name} · стр. {pos.page}
                          </small>
                        </a>
                        {panel === "marks" && (
                          <Button
                            label="Удалить закладку"
                            icon={X}
                            onClick={() => {
                              toggle(pos);
                              update();
                            }}
                          />
                        )}
                      </div>
                    )
                  );
                })}
                {panel === "marks" && !prefs.marks.length && (
                  <p>
                    Нажмите на значок закладки у документа или на нужной
                    странице.
                  </p>
                )}
                {panel === "recent" && !prefs.recent.length && (
                  <p>Здесь появятся открытые конспекты.</p>
                )}
              </div>
            )}
          </div>
        )}
      </dialog>
    </>
  );
}
if (launch) {
  const match = /^([a-zA-Z0-9_-]+?)_(\d+)(?:_(-?\d+))?$/.exec(launch);
  const doc = match && docById(match[1]);
  if (match && doc && +match[2] >= 1 && +match[2] <= doc.pages) {
    const y = Number(match[3]);
    history.replaceState(
      null,
      "",
      read({
        id: doc.id,
        page: +match[2],
        y: Number.isSafeInteger(y) && Math.abs(y) < 100000 ? y : undefined,
      }),
    );
  }
}
render(<App />, document.getElementById("app")!);
