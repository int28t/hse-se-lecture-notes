import { tg, type Cloud } from "./telegram";
import { prefs, docs, save, type Grade } from "./library";

// Each record belongs to one PDF. A null bookmark is a dated deletion.
type Value = number | null | Grade | [number, number | null];
type Row = [number, Value];
type Bucket = Record<string, Row>;
const prefix = "notes1_";
const local: Record<string, Bucket> = {};
const dirty = new Set<string>();
const user = tg?.initDataUnsafe.user?.id;
const key = "notes-sync-" + user;
const cloud = user && tg?.isVersionAtLeast("6.9") ? tg.CloudStorage : undefined;
if (user)
  try {
    Object.assign(local, JSON.parse(localStorage.getItem(key) ?? "{}"));
  } catch {}
function persist() {
  try {
    localStorage.setItem(key, JSON.stringify(local));
  } catch {}
}
function call<T>(fn: (callback: (error: unknown, value: T) => void) => void) {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(Error("Telegram timeout")), 8000);
    fn((err, data) => {
      clearTimeout(timer);
      if (err) reject(err);
      else resolve(data);
    });
  });
}
function apply(id: string, field: string, [time, value]: Row) {
  const doc = docs.find((d) => d.id === id);
  if (!doc) return;
  if (field === "pos" && Array.isArray(value)) {
    const [page, y] = value;
    if (!Number.isInteger(page) || page < 1 || page > doc.pages) return;
    prefs.recent = [
      { id, page, y: y ?? undefined, time },
      ...prefs.recent.filter((p) => p.id !== id),
    ].sort((a, b) => (b.time ?? 0) - (a.time ?? 0));
  } else if (
    field.startsWith("m") &&
    (value === null || typeof value === "number")
  ) {
    const page = Number(field.slice(1));
    if (!Number.isInteger(page) || page < 1 || page > doc.pages) return;
    prefs.marks = prefs.marks.filter((p) => p.id !== id || p.page !== page);
    if (value !== null)
      prefs.marks.unshift({
        id,
        page,
        y: value === -1 ? undefined : value,
        time,
      });
  } else if (
    field.startsWith("g") &&
    (value === "known" || value === "review" || value === "new")
  ) {
    prefs.grades[id + "/" + field.slice(1)] = value;
  }
}
let redraw = () => {};
async function merge(api: Cloud, keys: string[]) {
  if (!keys.length) return;
  const remote = await call<Record<string, string>>((cb) =>
    api.getItems(keys, cb),
  );
  let changed = false;
  for (const k of keys) {
    const id = k.slice(prefix.length + 2);
    const bucket = (local[k] ??= {});
    const rows: Bucket = JSON.parse(remote[k] || "{}");
    for (const [field, row] of Object.entries(rows)) {
      if (!Array.isArray(row) || !Number.isFinite(row[0])) continue;
      if (!bucket[field] || row[0] > bucket[field][0]) {
        bucket[field] = row;
        apply(id, field, row);
        changed = true;
      }
    }
    if (Object.keys(bucket).some((f) => !rows[f] || bucket[f][0] > rows[f][0]))
      dirty.add(k);
  }
  if (changed) {
    persist();
    save();
    redraw();
  }
}
let running = false,
  refresh = false,
  timer = 0;
async function sync() {
  if (!cloud || running || !navigator.onLine) return;
  running = true;
  try {
    if (refresh) {
      refresh = false;
      const keys = await call<string[]>((cb) => cloud.getKeys(cb));
      const all = [
        ...new Set([
          ...keys.filter((k) => k.startsWith(prefix)),
          ...Object.keys(local),
        ]),
      ];
      for (let i = 0; i < all.length; i += 20)
        await merge(cloud, all.slice(i, i + 20));
    }
    while (dirty.size) {
      const k = [...dirty][0];
      await merge(cloud, [k]);
      const value = JSON.stringify(local[k]);
      if (value.length > 4096) throw Error("Telegram storage limit");
      if (!(await call<boolean>((cb) => cloud.setItem(k, value, cb))))
        throw Error();
      if (value === JSON.stringify(local[k])) dirty.delete(k);
    }
  } catch {
    // Keep the journal for a retry on reconnect or next launch.
    refresh = true;
    return;
  } finally {
    running = false;
  }
  if (refresh) void sync();
}
export function record(
  id: string,
  field: string,
  value: Value,
  time = Date.now(),
) {
  if (!user) return;
  const k = prefix + field[0] + "_" + id;
  (local[k] ??= {})[field] = [time, value];
  persist();
  dirty.add(k);
  clearTimeout(timer);
  timer = window.setTimeout(sync, field === "pos" ? 800 : 0);
}
export function startSync(update: () => void) {
  if (!cloud) return;
  redraw = update;
  const pull = () => {
    refresh = true;
    void sync();
  };
  const visibility = () => (document.hidden ? void sync() : pull());
  document.addEventListener("visibilitychange", visibility);
  window.addEventListener("online", pull);
  tg?.onEvent("activated", pull);
  pull();
  return () => {
    document.removeEventListener("visibilitychange", visibility);
    window.removeEventListener("online", pull);
    tg?.offEvent("activated", pull);
  };
}

// Legacy installations shared a browser key. Only import on explicit request,
// with older timestamps so existing cloud changes and deletions win.
function legacyData() {
  if (!cloud) return;
  try {
    if (localStorage.getItem(key + "-imported")) return;
    const data = JSON.parse(localStorage.getItem("hse-notes-v1") ?? "null");
    if (
      data?.marks?.length ||
      data?.recent?.length ||
      Object.keys(data?.grades ?? {}).length
    )
      return data as typeof prefs;
  } catch {}
}
export const legacy = legacyData();
export function importLegacy() {
  if (!legacy) return;
  function put(id: string, field: string, value: Value, time = 1) {
    if (
      local[prefix + field[0] + "_" + id]?.[field] ||
      !docs.some((d) => d.id === id)
    )
      return;
    record(id, field, value, time);
    apply(id, field, [time, value]);
  }
  for (const p of legacy.marks ?? []) put(p.id, "m" + p.page, p.y ?? -1);
  for (const p of legacy.recent ?? [])
    put(p.id, "pos", [p.page, p.y ?? null], p.time);
  for (const [name, value] of Object.entries(legacy.grades ?? {})) {
    const split = name.indexOf("/");
    if (split > 0)
      put(name.slice(0, split), "g" + name.slice(split + 1), value);
  }
  save();
  try {
    localStorage.setItem(key + "-imported", "1");
  } catch {}
}
