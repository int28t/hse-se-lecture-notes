import { render } from "preact";
import { useLayoutEffect, useEffect, useRef, useState } from "preact/hooks";
import {
  Bookmark,
  Search,
  Menu,
  ChevronDown,
  ChevronRight,
  FileText,
  Layers,
  Moon,
  Sun,
  X,
  History,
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
  search,
  repo,
  type Doc,
} from "./library";
import { Reader } from "./reader";
import "@fontsource/pt-serif/cyrillic-400.css";
import "@fontsource/pt-serif/latin-400.css";
import "@fontsource/pt-sans/cyrillic-400.css";
import "@fontsource/pt-sans/latin-400.css";
import "@fontsource/pt-sans/cyrillic-700.css";
import "@fontsource/pt-sans/latin-700.css";
import "./style.css";

const panels = {
  courses: "Предметы",
  find: "Поиск по всем предметам",
  marks: "Закладки",
  recent: "История чтения",
};
type Panel = keyof typeof panels;
function Courses({ id, close }: { id: string; close?: () => void }) {
  return (
    <nav>
      {[2, 1].map((y) => (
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
  const list = search(q);
  return (
    <>
      <input
        class="query"
        type="search"
        autofocus
        placeholder="Предмет, конспект или тема"
        aria-label="Запрос"
        value={q}
        onInput={(e) => set(e.currentTarget.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && list.length) {
            const t = list[0];
            location.hash = read({ ...t, id: t.d.id });
          }
        }}
      />
      <div class="results">
        {!q.trim() ? (
          <p>Например, «тервер» или «нормальное распределение»</p>
        ) : list.length ? (
          list.map((t) => (
            <a href={read({ ...t, id: t.d.id })}>
              {t.label}
              <small>
                {subject(t.d.subject).name} ·{" "}
                {t.heading ? t.d.title : t.d.group} · стр. {t.page}
              </small>
            </a>
          ))
        ) : (
          <p>Совпадений нет. Попробуйте другое название.</p>
        )}
      </div>
    </>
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
      <div key={doc.id} class="row">
        <a href={read(pos)}>
          <Icon icon={FileText} />
          <span>{doc.title}</span>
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
            label={prefs.dark ? "Светлая тема" : "Тёмная тема"}
            icon={prefs.dark ? Sun : Moon}
            onClick={() => {
              prefs.dark = !prefs.dark;
              save();
              update();
            }}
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
                          <small>
                            {bundleDocs.length}{" "}
                            {bundleDocs.length === 3 ? "файла" : "листков"}
                          </small>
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
  const [hash, setHash] = useState(location.hash);
  const [panel, open] = useState<Panel | null>(null);
  const [rev, bump] = useState(0),
    update = () => bump(rev + 1);
  const dialog = useRef<HTMLDialogElement>(null);
  const [, mode, id, p, y] = hash.split("/");
  const doc = mode === "read" ? docById(id) : undefined;
  const s = subject(doc?.subject ?? (mode === "subject" ? id : prefs.course));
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
    document.documentElement.dataset.theme = prefs.dark ? "dark" : "light";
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
      {doc ? (
        <Reader
          key={doc.id}
          doc={doc}
          page={Math.max(1, Math.min(doc.pages, Math.floor(Number(p)) || 1))}
          y={y && Number.isFinite(+y) ? Number(y) : undefined}
          update={update}
        />
      ) : (
        <Catalog id={s.id} key={s.id} open={open} update={update} />
      )}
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
            {panel === "courses" ? (
              <Courses id={s.id} />
            ) : panel === "find" ? (
              <SearchResults />
            ) : (
              <div class="results">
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
render(<App />, document.getElementById("app")!);
