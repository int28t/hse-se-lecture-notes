import { supported, solutionPage, solutionRegions } from "./index-solutions.mjs";
import { gzipSync } from "node:zlib";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  lstatSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  cpSync,
  copyFileSync,
  readdirSync,
  unlinkSync,
} from "node:fs";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

const files = new Set(
  execFileSync("git", ["-C", "..", "ls-files", "-z"], { encoding: "utf8" })
    .split("\0")
    .filter((f) => /\.pdf$/i.test(f)),
);
const keyFor = (path) =>
  createHash("sha256").update(path).digest("hex").slice(0, 16);
const subjects = [],
  docs = [];
let subject;
function course(id, year, folder, name, title, aliases) {
  subject = {
    id,
    year,
    folder: (year === 2 ? "26-27_2course/" : "25-26_1course/") + folder + "/",
    name,
    title: title || name,
    aliases,
  };
  subjects.push(subject);
}
const lessons = "Лекции и семинары",
  exam = "Экзамен",
  coll = "Коллоквиум",
  kr = "Контрольная работа № 1";
function add(group, key, title, file, bundle = "") {
  const path = subject.folder + file,
    id = subject.id + "-" + key;
  if (!files.delete(path) || docs.some((d) => d.id === id))
    throw Error("Проверьте материал " + id + " " + path);
  docs.push({ subject: subject.id, id, title, path, group, bundle });
}
course(
  "tv",
  2,
  "prob-theory",
  "Теория вероятностей",
  "Теория вероятностей и математическая статистика",
  "тервер тв твимс матстат",
);
add(
  lessons,
  "lectures",
  "Конспект лекций",
  "lecture notes/probability-theory-lectures_26-27.pdf",
);
add(
  lessons,
  "seminars",
  "Семинары БПИ258",
  "seminars/probability-theory-seminars_26-27.pdf",
);
for (const f of [...files].sort())
  if (
    f.startsWith(subject.folder + "seminars/conditions/sem_") &&
    /\/sem_\d+\.pdf$/i.test(f)
  ) {
    const n = Number(f.match(/(\d+)\.pdf$/i)[1]);
    if (docs.some((d) => d.id === "tv-sheet-" + n)) continue;
    add(
      lessons,
      "sheet-" + n,
      "Семинар № " + n,
      f.slice(subject.folder.length),
      "Условия семинаров",
    );
  }
add(
  coll,
  "main",
  "Основной коллоквиум",
  "colloquium/probability-colloquium.pdf",
);
add(
  coll,
  "advanced",
  "Дополнительный коллоквиум",
  "advanced-colloquium/probability-advanced-colloquium.pdf",
);
add(
  coll,
  "tasks",
  "Обязательные задачи",
  "colloquium/required-problems/Список обязательных задач (1).pdf",
);
add(
  coll,
  "program",
  "Программа основного коллоквиума",
  "colloquium/colloquium-program.pdf",
  "Программы и другие издания",
);
add(
  coll,
  "advanced-program",
  "Программа дополнительного коллоквиума",
  "advanced-colloquium/colloquium-program-adv.pdf",
  "Программы и другие издания",
);
add(
  coll,
  "winter",
  "Дополнительный коллоквиум · зимнее издание",
  "advanced-colloquium/probability-advanced-colloquium-winter.pdf",
  "Программы и другие издания",
);
add(
  kr,
  "demo",
  "Демоверсия",
  "demo-and-test-cheat-sheet/probability-kr1-demo.pdf",
);
add(
  kr,
  "sheet",
  "Шпаргалка",
  "demo-and-test-cheat-sheet/probability-kr1-cheat-sheet.pdf",
);
course(
  "algo",
  2,
  "algo",
  "Алгоритмы и структуры данных",
  "",
  "аисд алгоритмы алгосы",
);
add(
  lessons,
  "seminars",
  "Семинары БПИ252",
  "seminars/algorithms-seminars_26-27.pdf",
);
add(exam, "exam", "Ответы на вопросы", "exam/algorithms-exam_26-27.pdf");
add(exam, "sheet", "Шпаргалка", "читлист/algorithms-cheat-sheet.pdf");
course(
  "kpo",
  2,
  "kpo",
  "КПО",
  "Конструирование программного обеспечения",
  "кпо",
);
add(coll, "notes", "Конспект к коллоквиуму", "colloquium/kpo-colloquium.pdf");
add(coll, "program", "Программа", "colloquium/colloquium-program.pdf");
course(
  "finance",
  2,
  "Minor - Financial Markets and Institutions",
  "Финансовые рынки",
  "Финансовые рынки и институты",
  "майнор финрынки",
);
add(lessons, "lectures", "Лекции 1–7", "lectures notes/main.pdf");
add(lessons, "seminars", "Семинарские задачи", "семинары/семинары.pdf");
add(lessons, "all", "Лекции одним файлом", "financial_markets_all.pdf");
add(
  "Собеседование",
  "interview",
  "Подготовка к собеседованию",
  "собеседование/main.pdf",
);
course("algebra", 1, "algebra", "Алгебра", "", "линал линейная");
add(
  lessons,
  "lectures",
  "Конспект лекций",
  "lecture notes/algebra-lectures_25-26.pdf",
);
for (const f of [...files].sort((a, b) =>
  a.localeCompare(b, "ru", { numeric: true }),
))
  if (f.startsWith(subject.folder + "seminar materials/")) {
    const base = f.split("/").pop().slice(0, -4);
    const key =
      base === "Медведь - SVD и полярное"
        ? "svd"
        : base
            .toLowerCase()
            .replace(/[^a-z0-9+_].*/, "")
            .replace("+", "plus");
    add(
      lessons,
      key && !docs.some((d) => d.id === "algebra-" + key) ? key : keyFor(f),
      base
        .replace(/^alg(\d+)/i, "Листок $1")
        .replace("_ext", " (расширенный)")
        .replace("_red", " (редакция)")
        .replace("not official", "неофициальный")
        .replace("Alg_inf", "Семинар ∞"),
      f.slice(subject.folder.length),
      "Семинарские листки",
    );
  }
add(coll, "coll", "Коллоквиум № 2", "colloquium-2/intro.pdf");
add(
  coll,
  "proofs",
  "Вопросы с доказательством",
  "colloquium-2/Коллоквиум2_Вопросы_с_доказательством_2026.pdf",
);
add(
  coll,
  "defs",
  "Определения",
  "colloquium-2/Коллоквиум2_Определения_2026.pdf",
);
[
  "Векторные пространства",
  "Линейные отображения и матрицы",
  "Билинейные и квадратичные формы",
  "Финал",
].forEach((t, i) =>
  add(
    exam,
    "paper-" + (i + 1),
    t,
    "exam/papers/paper-" + (i + 1) + "/paper-" + (i + 1) + ".pdf",
  ),
);
add(exam, "exam-def", "Конспект определений", "exam/papers/def/intro.pdf");
add(
  exam,
  "program",
  "Программа определений",
  "exam/papers/def/Определения_Экзамен_4модуль_2026_Final.pdf",
);
course("calc", 1, "calculus", "Математический анализ", "", "матан матанализ");
add(
  lessons,
  "lectures",
  "Конспект лекций",
  "lecture notes/calculus-lectures_25-26.pdf",
);
add(
  coll,
  "coll",
  "Конспект к коллоквиуму",
  "colloquium/calculus-colloquium_25-26.pdf",
);
add(
  coll,
  "program",
  "Программа",
  "colloquium/Программа коллоквиума весна 26 FINAL.pdf",
);
add("Контрольная работа № 5", "sheet", "Шпаргалка", "сheat sheet/intro.pdf");
course("dm", 1, "discret-math", "Дискретная математика", "", "дискра дм");
add(
  lessons,
  "seminars",
  "Семинары (черновик)",
  "seminar notes/discrete-math-seminars_25-26.pdf",
);
course("cpp", 1, "cpp", "C++", "", "плюсы cpp си");
add(
  coll,
  "coll",
  "Конспект к коллоквиуму",
  "colloquium/cpp-colloquium_25-26.pdf",
);
[
  "oop_summary",
  "matrix_start",
  "matrix_friend",
  "matrix_proxy",
  "matrix_copy",
].forEach((f, i) =>
  add(
    "Дополнительные материалы",
    "lecture-" + (11 + i),
    "Лекция " +
      (11 + i) +
      ". " +
      ["ООП", "Матрицы", "Дружественные функции", "Прокси", "Копирование"][i],
    "bonus-materials/lecture_" + (11 + i) + "_" + f + ".pdf",
  ),
);
course("econ", 1, "economics", "Экономика", "", "эконом");
add(
  lessons,
  "seminars",
  "Семинары (черновик)",
  "seminars/economics-seminars_25-26.pdf",
);
add(
  "Шпаргалки",
  "sheet",
  "Шпаргалка (черновик)",
  "cheatsheet/economics-cheatsheet_25-26.pdf",
);
add(
  "Шпаргалки",
  "macro",
  "Формулы по макроэкономике",
  "cheatsheet/macro-formulas.pdf",
);
// Unlisted notes get stable URLs derived from their repository paths.
const readable = (value) => value.replace(/[_-]+/g, " ").trim();
for (const path of files) {
  const match = /^(\d\d-\d\d_(\d+)course\/([^/]+)\/)(.+)\.pdf$/i.exec(path);
  if (!match || /\/(figures|files|assets|images|build|out)\//i.test(path))
    continue;
  const [, folder, year, dir, stem] = match;
  subject = subjects.find((s) => s.folder === folder);
  if (!subject) {
    const name = readable(dir);
    subject = {
      id: "course-" + keyFor(folder),
      year: Number(year),
      folder,
      name,
      title: name,
      aliases: "",
    };
    subjects.push(subject);
  }
  const parts = stem.split("/");
  const name = parts.pop();
  const title =
    /^(main|intro|index)$/i.test(name) && parts.length
      ? parts.join(" / ")
      : name;
  add(
    "Другие материалы",
    "pdf-" + keyFor(path),
    readable(title),
    path.slice(folder.length),
  );
  console.log("Автоматически добавлен", path);
}

mkdirSync("public/pdf", { recursive: true });
copyFileSync("manifest.webmanifest", "public/manifest.webmanifest");
for (const f of readdirSync("public/pdf"))
  if (f.endsWith(".pdf") && !docs.some((d) => d.id + ".pdf" === f))
    unlinkSync("public/pdf/" + f);
for (const dir of ["cmaps", "standard_fonts", "wasm", "iccs"])
  cpSync("node_modules/pdfjs-dist/" + dir, "public/" + dir, {
    recursive: true,
  });
for (const pkg of [
  "@fontsource/pt-sans",
  "@fontsource/pt-serif",
  "pdfjs-dist",
  "lucide",
  "preact",
]) {
  copyFileSync(
    "node_modules/" + pkg + "/LICENSE",
    "public/" + pkg.split("/").pop() + "-license.txt",
  );
}
// Group text by page and bookmark so a match opens the right exercise.
const sections = [];
async function indexPage(doc, page, layouts) {
  const { items } = await page.getTextContent();
  if (supported.has(doc.id)) layouts.push(solutionPage(page, items));
  const anchors = doc.outline
    .filter((t) => t.page === page.pageNumber && t.y != null)
    .sort((a, b) => b.y - a.y);
  let next = 0,
    anchor = null,
    text = "";
  function flush() {
    const clean = text
      .replace(/(\p{L})-\n(?=\p{Ll})/gu, "$1")
      .replace(/\s+/g, " ")
      .trim();
    if (clean) sections.push([doc.id, page.pageNumber, anchor, clean]);
    text = "";
  }
  for (const item of items) {
    if (!("str" in item)) continue;
    const y = item.transform[5];
    if (item.str.trim() && next < anchors.length && y <= anchors[next].y) {
      flush();
      while (next < anchors.length && y <= anchors[next].y)
        anchor = anchors[next++].y;
    }
    text += item.str + (item.hasEOL ? "\n" : "");
  }
  flush();
  page.cleanup();
}
for (const doc of docs) {
  const src = "../" + doc.path;
  if (!lstatSync(src).isFile()) throw Error("Ожидался обычный PDF: " + src);
  copyFileSync(src, "public/pdf/" + doc.id + ".pdf");
  const data = readFileSync(src);
  doc.version = keyFor(data);
  doc.size = data.length;
  const [stamp, status] = execFileSync(
    "git",
    ["log", "-1", "--format=%ct", "--name-status", "--no-renames", "--", src],
    { encoding: "utf8" },
  )
    .trim()
    .split(/\s+/);
  doc.changed = Number(stamp);
  doc.added = status === "A";
  const task = getDocument({
    data: new Uint8Array(data),
    verbosity: 0,
  });
  const pdf = await task.promise;
  doc.pages = pdf.numPages;
  doc.outline = [];
  async function visit(items, depth = 0) {
    for (const item of items || []) {
      const dest =
        typeof item.dest === "string"
          ? await pdf.getDestination(item.dest)
          : item.dest;
      if (dest?.[0] != null) {
        const page =
          1 +
          (typeof dest[0] === "number"
            ? dest[0]
            : await pdf.getPageIndex(dest[0]));
        const y = dest[1].name === "XYZ" ? dest[3] : null;
        // These LaTeX bookmarks omit math symbols visible on the printed page.
        let title = item.title.trim();
        if (doc.id === "tv-lectures")
          title = title
            .replace("Свойства -алгебры", "Свойства σ-алгебры")
            .replace("-кольца и -кольца", "σ-кольца и δ-кольца");
        doc.outline.push({ title, page, depth, y });
      }
      await visit(item.items, depth + 1);
    }
  }
  await visit(await pdf.getOutline());
  const layouts = [];
  for (let n = 1; n <= doc.pages; n++)
    await indexPage(doc, await pdf.getPage(n), layouts);
  doc.solutions = layouts.length ? solutionRegions(doc, layouts) : [];
  await task.destroy();
}
const bytes = gzipSync(JSON.stringify(sections));
const searchFile = "search-" + keyFor(bytes) + ".bin";
for (const name of readdirSync("public"))
  if (/^search-[a-f0-9]{16}\.bin$/.test(name) && name !== searchFile)
    unlinkSync("public/" + name);
writeFileSync("public/" + searchFile, bytes);
writeFileSync("catalog.json", JSON.stringify({ subjects, docs, searchFile }));
console.log(
  docs.length +
    " PDF, " +
    docs.flatMap((d) => d.outline).length +
    " заголовков",
);
