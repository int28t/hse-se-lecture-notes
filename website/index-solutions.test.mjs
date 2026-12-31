import test from "node:test";
import assert from "node:assert/strict";
import { solutionRegions } from "./index-solutions.mjs";

const heading = (page, y, title = "Задача 1") => ({ page, y, title, depth: 1 });
const page = (y) => ({ height: 800, markers: y ? [{ y, top: y + 15 }] : [] });
const regions = (outline, pages) =>
  solutionRegions({ outline, pages: pages.length }, pages);

test("Условие и следующая задача остаются видимыми", () => {
  const [task] = regions(
    [heading(1, 740), heading(1, 300, "Задача 2")],
    [page(500)],
  );
  assert.deepEqual(task.parts, [
    { page: 1, top: 1 - 515 / 800, bottom: 300 / 800 },
  ]);
});
test("Продолжение решения относится к той же задаче", () => {
  const [task] = regions(
    [heading(1, 740), heading(3, 420, "Задача 2")],
    [page(500), page(), page()],
  );
  assert.deepEqual(
    task.parts.map((s) => s.page),
    [1, 2, 3],
  );
  assert.equal(task.parts[2].bottom, 420 / 800);
});
test("Если решение начинается на следующей странице, условие не закрывается", () => {
  const [task] = regions(
    [heading(1, 280), heading(3, 750, "Задача 2")],
    [page(), page(735), page()],
  );
  assert.deepEqual(
    task.parts.map((s) => s.page),
    [2],
  );
});
test("Без метки решения и в разделах теории ничего не скрывается", () => {
  assert.deepEqual(
    regions([heading(1, 700), heading(2, 740, "Теорема")], [page(), page(520)]),
    [],
  );
});
