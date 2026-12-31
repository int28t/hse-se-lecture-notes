import test from "node:test";
import assert from "node:assert/strict";
import { compact, locate } from "./anchors.ts";

const anchor = {
  page: 2,
  offset: 0,
  quote: "Нормальное распределение",
  before: "случайнаявеличина",
  after: "определение",
};
const page = (text) => compact(text);

test("Цитата переехала на другую страницу и изменила переносы", () => {
  const match = locate(
    anchor,
    new Map([
      [2, "Введение"],
      [7, page("6.6 Нормальное распре-\nделение")],
    ]),
  );
  assert.equal(match.page, 7);
  assert.equal(match.offset, 3);
});
test("Контекст отличает раздел от пункта оглавления", () => {
  const match = locate(
    anchor,
    new Map([
      [2, page(anchor.quote + " ... 7")],
      [7, page(anchor.quote + " определение")],
    ]),
  );
  assert.equal(match.page, 7);
});
test("При неоднозначном совпадении не выбираем даже исходную страницу", () => {
  const text = page(anchor.quote);
  assert.equal(
    locate(
      anchor,
      new Map([
        [2, text],
        [3, text],
      ]),
    ),
    undefined,
  );
});
test("Удалённый текст и короткий фрагмент без контекста требуют ручной привязки", () => {
  assert.equal(locate(anchor, new Map([[1, "Введение"]])), undefined);
  assert.equal(
    locate({ ...anchor, quote: "x" }, new Map([[1, "x"]])),
    undefined,
  );
});
