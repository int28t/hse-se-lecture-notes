import { useEffect, useState } from "preact/hooks";
import { Download, Trash2, RefreshCw } from "lucide";
import { Icon, docs, pdf, read, subject, type Doc } from "./library";

const supported =
  import.meta.env.PROD && "serviceWorker" in navigator && "caches" in window;
const root = new URL("./", document.baseURI).href;
const cacheName = "notes-pdf:" + root;
const url = (d: Doc) => new URL(pdf(d), root).href;
const available = new Map<string, string>();
let busy = false,
  error = "";
const changes = new EventTarget();
function notify() {
  changes.dispatchEvent(new Event("change"));
}

async function setup() {
  const reg = await navigator.serviceWorker.register("./sw.js", {
    scope: "./",
  });
  if (reg.active) return;
  const worker = reg.installing ?? reg.waiting;
  if (!worker) throw Error();
  await new Promise<void>((resolve, reject) => {
    const check = () => {
      if (worker.state === "activated") resolve();
      if (worker.state === "redundant") reject(Error());
    };
    worker.addEventListener("statechange", check);
    check();
  });
}

async function store(cache: Cache, d: Doc) {
  const response = await fetch(url(d), { cache: "reload" });
  if (response.status !== 200) throw Error();
  const bytes = await response.clone().arrayBuffer();
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  const hash = Array.from(digest.slice(0, 8), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
  if (hash !== d.version) throw Error();
  await cache.put(url(d), response);
  const old = available.get(d.id);
  available.set(d.id, url(d));
  if (old && old !== url(d)) await cache.delete(old);
}

async function change(items: Doc[], remove = false) {
  if (busy) return;
  busy = true;
  error = "";
  notify();
  try {
    if (!remove) await setup();
    const cache = await caches.open(cacheName);
    for (const d of items) {
      if (remove) {
        await cache.delete(available.get(d.id) ?? url(d));
        available.delete(d.id);
      } else if (available.get(d.id) !== url(d)) await store(cache, d);
      notify();
    }
  } catch {
    error =
      "Не удалось изменить офлайн-копии. Проверьте соединение и свободное место.";
  } finally {
    busy = false;
    notify();
  }
}
async function refresh() {
  if (!supported || busy || !(await caches.has(cacheName))) return;
  const cache = await caches.open(cacheName);
  const requests = await cache.keys();
  if (busy) return;
  available.clear();
  for (const r of requests) {
    const id = new URL(r.url).pathname
      .split("/")
      .pop()
      ?.replace(/\.pdf$/, "");
    if (id) available.set(id, r.url);
  }
  notify();
  const stale = docs.filter(
    (d) => available.has(d.id) && available.get(d.id) !== url(d),
  );
  if (navigator.onLine && stale.length) await change(stale);
}
const sync = () =>
  refresh().catch(() => {
    error = "Браузер ограничил доступ к хранилищу.";
    notify();
  });
if (supported) {
  void sync();
  window.addEventListener("online", sync);
}

function size(items: Doc[]) {
  return (
    (items.reduce((sum, d) => sum + d.size, 0) / 1048576).toLocaleString("ru", {
      maximumFractionDigits: 2,
    }) + " МБ"
  );
}
export function Offline({ course }: { course: string }) {
  const [, render] = useState(0);
  const [onlySaved, select] = useState(!navigator.onLine);
  useEffect(() => {
    const update = () => render((n) => n + 1);
    changes.addEventListener("change", update);
    void sync();
    return () => changes.removeEventListener("change", update);
  }, []);
  if (!supported)
    return (
      <p>Офлайн-режим недоступен. Откройте сайт в обычном браузере по HTTPS.</p>
    );
  const materials = docs.filter((d) => d.subject === course);
  const saved = docs.filter((d) => available.has(d.id));
  const missing = materials.filter((d) => available.get(d.id) !== url(d));
  const list = onlySaved ? saved : materials;
  return (
    <div class="offline">
      <div class="switches">
        <button aria-pressed={!onlySaved} onClick={() => select(false)}>
          {subject(course).name}
        </button>
        <button aria-pressed={onlySaved} onClick={() => select(true)}>
          Сохранено · {saved.length}
        </button>
      </div>
      {!onlySaved && missing.length > 0 && (
        <button disabled={busy} class="more" onClick={() => change(missing)}>
          Сохранить весь предмет · {size(missing)}
        </button>
      )}
      <small role="status">
        {busy
          ? "Сохранение…"
          : error ||
            "Копии доступны в этом браузере. Удаление копии не затронет закладки."}
      </small>
      <div class="results">
        {list.map((d) => {
          const has = available.has(d.id);
          const stale = has && available.get(d.id) !== url(d);
          const remove = has && !stale;
          const label =
            (remove ? "Удалить копию" : stale ? "Обновить" : "Сохранить") +
            " — " +
            d.title;
          return (
            <div class="saved">
              <a href={read({ id: d.id, page: 1 })}>
                {d.title}
                <small>
                  {onlySaved ? subject(d.subject).name : d.group} · {size([d])}
                  {stale ? " · Есть обновление" : has ? " · Сохранено" : ""}
                </small>
              </a>
              <button
                disabled={busy}
                class="icon"
                aria-label={label}
                title={label}
                onClick={() => change([d], remove)}
              >
                <Icon icon={remove ? Trash2 : stale ? RefreshCw : Download} />
              </button>
            </div>
          );
        })}
        {!list.length && <p>Пока нет сохранённых конспектов.</p>}
      </div>
    </div>
  );
}
