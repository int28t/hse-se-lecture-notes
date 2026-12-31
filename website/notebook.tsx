import { useState } from "preact/hooks";
import { Pencil, Trash2 } from "lucide";
import { Button, docById, read, subject, type Position } from "./library";
import {
  allNotes,
  blank,
  colors,
  detached,
  requestFocus,
  useNotes,
  valid,
  write,
  type Note,
} from "./notes";

function backup() {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify({ format: "hse-notes-v1", notes: allNotes() })], {
      type: "application/json",
    }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "notes-" + new Date().toISOString().slice(0, 10) + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
async function restore(file: File) {
  const data = JSON.parse(await file.text());
  if (
    data?.format !== "hse-notes-v1" ||
    !Array.isArray(data.notes) ||
    !data.notes.every(valid)
  )
    throw Error();
  const existing = new Map(allNotes().map((n) => [n.uid, n]));
  let count = 0;
  for (const n of data.notes as Note[]) {
    const prev = existing.get(n.uid);
    if (prev) {
      if (
        prev.comment === n.comment &&
        prev.color === n.color &&
        prev.quote === n.quote
      )
        continue;
      n.uid = crypto.randomUUID();
    }
    write(n);
    existing.set(n.uid, n);
    count++;
  }
  return count;
}
export function Notebook({
  pos,
  initial,
  close,
}: {
  pos?: Position;
  initial?: Note;
  close: () => void;
}) {
  const { list, error } = useNotes();
  const [draft, set] = useState(initial);
  const [message, say] = useState("");
  const [all, showAll] = useState(!pos);
  const [q, query] = useState("");
  const doc = pos && docById(pos.id);
  const filtered = list.filter(
    (n) =>
      (all || n.id === pos?.id) &&
      [n.title, n.comment, n.quote]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  const orphaned = list.filter((n) => n.id === draft?.id && detached(n));
  const [source, bind] = useState("");
  function remove(n: Note) {
    if (!confirm("Удалить выделение и заметку?")) return;
    try {
      write(n, true);
      if (draft) close();
    } catch {
      say("Не удалось удалить запись.");
    }
  }
  if (draft)
    return (
      <form
        class="noteEditor"
        onSubmit={(e) => {
          e.preventDefault();
          try {
            write({ ...draft, updated: Date.now() });
            close();
          } catch {
            say(
              "Не удалось сохранить. Проверьте свободное место и доступ к хранилищу.",
            );
          }
        }}
      >
        <small>
          {draft.title} · стр. {draft.page}
        </small>
        {draft.quote && (
          <blockquote class={draft.color}>{draft.quote}</blockquote>
        )}
        {initial && !initial.updated && orphaned.length > 0 && (
          <select
            aria-label="Привязать прежнюю заметку"
            value={source}
            onChange={(e) => {
              const id = e.currentTarget.value;
              const old = orphaned.find((n) => n.uid === id);
              bind(id);
              set(
                old
                  ? {
                      ...initial,
                      uid: old.uid,
                      comment: old.comment,
                      color: old.color,
                    }
                  : initial,
              );
            }}
          >
            <option value="">Новая запись</option>
            {orphaned.map((n) => (
              <option value={n.uid}>
                Перенести сюда · {(n.comment || n.quote).slice(0, 52)}
              </option>
            ))}
          </select>
        )}
        <textarea
          placeholder="Напишите заметку…"
          aria-label="Текст заметки"
          value={draft.comment}
          onInput={(e) => set({ ...draft, comment: e.currentTarget.value })}
        />
        <div class="noteActions">
          {Object.entries(colors).map(([color, label]) => (
            <button
              type="button"
              aria-label={label}
              aria-pressed={draft.color === color}
              onClick={() => set({ ...draft, color: color as Note["color"] })}
            >
              <i class={"swatch " + color} />
            </button>
          ))}
          <button
            class="noteSave"
            disabled={!draft.quote && !draft.comment.trim()}
          >
            Сохранить
          </button>
        </div>
        {draft.updated > 0 && (
          <button type="button" onClick={() => remove(draft)}>
            Удалить запись
          </button>
        )}
        <small role="status">{message}</small>
      </form>
    );
  return (
    <div class="notebook">
      {doc && pos && (
        <div class="noteActions">
          <button onClick={() => set(blank(doc, pos))}>
            + Заметка к стр. {pos.page}
          </button>
          <button onClick={() => showAll(!all)}>
            {all ? "В этом PDF" : "Все конспекты"}
          </button>
        </div>
      )}
      <input
        class="query"
        placeholder="Поиск по заметкам и цитатам"
        aria-label="Поиск по заметкам"
        type="search"
        value={q}
        onInput={(e) => query(e.currentTarget.value)}
      />
      <div class="results">
        {!filtered.length && (
          <p>
            {q
              ? "Совпадений нет."
              : "Выделите текст на одной странице PDF и выберите цвет или «Заметка»."}
          </p>
        )}
        {filtered.map((n) => {
          const d = docById(n.id);
          const stale = detached(n);
          return (
            <article class={"entry " + n.color} key={n.uid}>
              <div class="noteActions">
                <small>
                  {d ? subject(d.subject).name : "Документ недоступен"} ·{" "}
                  {d?.title ?? n.title}
                </small>
                <Button
                  label="Изменить"
                  icon={Pencil}
                  onClick={() => {
                    say("");
                    set(n);
                  }}
                />
                <Button
                  label="Удалить"
                  icon={Trash2}
                  onClick={() => remove(n)}
                />
              </div>
              {n.quote && <blockquote>{n.quote}</blockquote>}
              {n.comment && <p>{n.comment}</p>}
              {stale && (
                <small>
                  Прежняя версия · стр. {n.page}.{" "}
                  {d &&
                    (n.quote
                      ? "Выделите фрагмент в новой версии, нажмите «Заметка» и выберите эту запись."
                      : "Откройте нужную страницу и привяжите запись в «Моих заметках».")}
                  {doc && pos && n.id === doc.id && !n.quote && (
                    <button
                      class="more"
                      onClick={() =>
                        set({
                          ...n,
                          page: pos.page,
                          y: pos.y,
                          version: doc.version,
                        })
                      }
                    >
                      Привязать к стр. {pos.page}
                    </button>
                  )}
                </small>
              )}
              {d && (
                <a
                  href={read({
                    id: n.id,
                    page: Math.min(d.pages, n.page),
                    y: stale ? undefined : n.y,
                  })}
                  onClick={() => {
                    if (!stale && n.quote) requestFocus(n);
                  }}
                >
                  {stale ? "Открыть документ" : "Перейти · стр. " + n.page}
                </a>
              )}
            </article>
          );
        })}
      </div>
      <div class="noteActions">
        <button
          onClick={() => {
            try {
              backup();
            } catch {
              say("Не удалось создать копию.");
            }
          }}
          disabled={!list.length}
        >
          Экспорт
        </button>
        <label>
          Импорт
          <input
            type="file"
            accept=".json,application/json"
            onChange={async (e) => {
              const file = e.currentTarget.files?.[0];
              e.currentTarget.value = "";
              if (!file) return;
              try {
                say("Добавлено записей: " + (await restore(file)));
              } catch {
                say(
                  "Проверьте файл и свободное место. Существующие записи сохранены.",
                );
              }
            }}
          />
        </label>
      </div>
      <small role="status">
        {message ||
          error ||
          "Записи хранятся на этом устройстве. Скачайте копию перед очисткой данных."}
      </small>
    </div>
  );
}
