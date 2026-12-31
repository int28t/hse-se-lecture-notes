import { record } from "./cloud";
import { haptic } from "./telegram";
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { ArrowLeft, Check, Circle, RotateCcw, Shuffle, SunMoon } from "lucide";
import {
  Button,
  Icon,
  prefs,
  save,
  subject,
  type Doc,
  type Grade,
  type Topic,
} from "./library";
import { Reader } from "./reader";

// Opt in only after checking which outline level contains exam questions.
const depths = new Map([["tv-main", 1]]);
export function questions(doc: Doc) {
  const depth = depths.get(doc.id);
  return depth === undefined
    ? []
    : doc.outline.filter((t) => t.depth === depth);
}
const states = { new: "Не изучал", review: "Повторить", known: "Знаю" };
const icons = { new: Circle, review: RotateCcw, known: Check };
export function Study({
  doc,
  number,
  update,
  chooseTheme,
}: {
  doc: Doc;
  number: number;
  update: () => void;
  chooseTheme: () => void;
}) {
  const all = questions(doc);
  const [shown, reveal] = useState(false);
  const [filter, select] = useState<Grade | "all">("all");
  const base = "#/study/" + doc.id;
  const ticket = all[number - 1];
  const title = (t: Topic) => t.title.replace(/^\d+\s+/, "");
  const key = (t: Topic) => doc.id + "/" + title(t);
  const grade = (t: Topic) => prefs.grades[key(t)] ?? "new";
  const known = all.filter((t) => grade(t) === "known").length;
  const visible = all.filter((t) => filter === "all" || grade(t) === filter);
  const listScroll = useRef(0);
  useLayoutEffect(() => {
    reveal(false);
    scrollTo(0, ticket ? 0 : listScroll.current);
    if (ticket) return;
    const track = () => {
      listScroll.current = scrollY;
    };
    addEventListener("scroll", track);
    return () => removeEventListener("scroll", track);
  }, [number]);
  const pool = visible.filter((t) => t !== ticket);
  function mark(value: Grade) {
    haptic();
    record(doc.id, "g" + title(ticket), value);
    prefs.grades[key(ticket)] = value;
    save();
    update();
    location.replace(base);
  }
  function draw() {
    const pending = pool.filter((t) => grade(t) !== "known");
    const choices = pending.length ? pending : pool;
    const next = choices[Math.floor(Math.random() * choices.length)];
    if (next) location.hash = base + "/" + (all.indexOf(next) + 1);
  }
  const random = (
    <button class="draw" onClick={draw}>
      <Icon icon={Shuffle} />
      {ticket ? "Другой билет" : "Вытянуть билет"}
    </button>
  );
  const grades = ticket && (
    <div class="grades">
      {(Object.keys(states) as Grade[]).map((value) => (
        <button
          aria-pressed={grade(ticket) === value}
          onClick={() => mark(value)}
        >
          <Icon icon={icons[value]} />
          {states[value]}
        </button>
      ))}
    </div>
  );
  if (ticket && shown)
    return (
      <div class="answer">
        <Reader
          doc={doc}
          page={ticket.page}
          y={ticket.y ?? undefined}
          ticket={number}
          update={update}
          chooseTheme={chooseTheme}
        />
        {grades}
      </div>
    );
  return (
    <main class="study">
      <div class="bar">
        <a href={ticket ? base : "#/subject/" + doc.subject}>
          <Icon icon={ArrowLeft} />
          {ticket ? "К вопросам" : subject(doc.subject).name}
        </a>
        <Button label="Тема чтения" icon={SunMoon} onClick={chooseTheme} />
      </div>
      {ticket ? (
        <section class="ticket">
          <small>
            Вопрос {number} из {all.length} · {states[grade(ticket)]}
          </small>
          <h1>{title(ticket)}</h1>
          <button
            class="showAnswer"
            onClick={() => {
              scrollTo(0, 0);
              reveal(true);
            }}
          >
            Показать ответ
          </button>
          {pool.length > 0 && random}
          {grades}
        </section>
      ) : (
        <>
          <h1>{doc.title}</h1>
          <div class="meter">
            <span>
              Знаю {known} из {all.length}
            </span>
            <progress max={all.length} value={known} />
          </div>
          <div class="bar">
            <select
              aria-label="Статус вопроса"
              value={filter}
              onChange={(e) => select(e.currentTarget.value as typeof filter)}
            >
              <option value="all">Все вопросы</option>
              {Object.entries(states).map(([v, label]) => (
                <option value={v}>
                  {label} · {all.filter((t) => grade(t) === v).length}
                </option>
              ))}
            </select>
            {visible.length > 0 && random}
          </div>
          {visible.map((t) => (
            <a class="question" href={base + "/" + (all.indexOf(t) + 1)}>
              <span>{t.title}</span>
              <small data-grade={grade(t)}>
                <Icon icon={icons[grade(t)]} />
                {states[grade(t)]}
              </small>
            </a>
          ))}
          {!visible.length && <p>В этой группе пока нет вопросов.</p>}
        </>
      )}
    </main>
  );
}
