import { execFileSync } from "node:child_process";
import {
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
files.delete("26-27_2course/prob-theory/colloquium/figures/party-let-p.pdf");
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
  if (f.startsWith(subject.folder + "seminars/conditions/")) {
    const n = Number(f.match(/(\d+)\.pdf$/)[1]);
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
    const key = base.startsWith("М")
      ? "svd"
      : base
          .toLowerCase()
          .replace(/[^a-z0-9+_].*/, "")
          .replace("+", "plus");
    add(
      lessons,
      key,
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
if (files.size)
  throw Error(
    "Добавьте в каталог или исключите явно: " + [...files].join(", "),
  );

mkdirSync("public/pdf", { recursive: true });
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
for (const doc of docs) {
  const src = "../" + doc.path;
  copyFileSync(src, "public/pdf/" + doc.id + ".pdf");
  const task = getDocument({
    data: new Uint8Array(readFileSync(src)),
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
        doc.outline.push({ title: item.title.trim(), page, depth, y });
      }
      await visit(item.items, depth + 1);
    }
  }
  await visit(await pdf.getOutline());
  await task.destroy();
}
writeFileSync("catalog.json", JSON.stringify({ subjects, docs }));
console.log(
  docs.length +
    " PDF, " +
    docs.flatMap((d) => d.outline).length +
    " заголовков",
);
