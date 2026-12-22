import test from "node:test";
import assert from "node:assert/strict";
import { readSheet } from "read-excel-file/node";
import { parseBankRows, classify, balanceFor, toCents, toIsoDate } from "../lib/bank.ts";
import { parseEuros } from "../lib/money.ts";

test("importes en formato español y numérico", () => {
  assert.equal(toCents(-63.28), -6328);
  assert.equal(toCents("1.234,56"), 123456);
  assert.equal(toCents("abc"), null);
  assert.equal(parseEuros("1.234,56"), 123456);
  assert.equal(parseEuros("12,5"), 1250);
  assert.equal(parseEuros("12.50"), 1250);
  assert.equal(parseEuros("1,234"), null);
  assert.equal(parseEuros("0,001"), null);
});

test("fechas", () => {
  assert.equal(toIsoDate("05/12/2026"), "2026-12-05");
  assert.equal(toIsoDate(new Date(Date.UTC(2026, 11, 5))), "2026-12-05");
  assert.equal(toIsoDate("nada"), null);
});

test("extracto de ejemplo: cabecera, signos, divisa, duplicados y saldo", async () => {
  const sheet = (await readSheet("tests/fixtures/extracto.xlsx")) as unknown[][];
  const res = await parseBankRows(sheet);
  assert.equal(res.rows.length, 4);
  assert.equal(res.errors.length, 1);
  assert.match(res.errors[0], /USD/);
  assert.equal(res.newestFirst, true);
  const [nom, m1, m2, ibd] = res.rows;
  assert.equal(nom.kind, "income"); assert.equal(nom.cents, 215040);
  assert.equal(m1.kind, "expense"); assert.equal(ibd.cents, 123450);
  assert.match(nom.externalId, /^banco:[0-9a-f]{64}:[1-9][0-9]*$/);
  assert.notEqual(m1.externalId, m2.externalId);
  assert.deepEqual(balanceFor(res.rows, res.newestFirst), { date: "2026-12-15", cents: 412055 });
  // mismo contenido ⇒ mismas referencias (estable entre cargas)
  const again = await parseBankRows(sheet);
  assert.deepEqual(again.rows.map((r) => r.externalId), res.rows.map((r) => r.externalId));
});

test("misma línea repetida con mismo saldo recibe sufijo incremental", async () => {
  const head = ["Fecha Operación", "Fecha Valor", "Concepto", "Importe", "Divisa", "Saldo"];
  const d = new Date(Date.UTC(2026, 11, 1));
  const res = await parseBankRows([head, [d, d, "CAFE", -1.5, "EUR", 10], [d, d, "CAFE", -1.5, "EUR", 10]]);
  assert.match(res.rows[0].externalId, /:1$/); assert.match(res.rows[1].externalId, /:2$/);
});

test("clasificación: prioridad, longitud y tipo", () => {
  const rules = [
    { kind: "expense" as const, match_type: "contains" as const, pattern: "mercadona", category_id: "A", priority: 100 },
    { kind: "expense" as const, match_type: "contains" as const, pattern: "mercadona online", category_id: "B", priority: 100 },
    { kind: "income" as const, match_type: "starts_with" as const, pattern: "NÓMINA", category_id: "N", priority: 1000 },
  ];
  assert.equal(classify("Compra MERCADONA ONLINE 4", "expense", rules), "B");
  assert.equal(classify("COMPRA Mercadona", "expense", rules), "A");
  assert.equal(classify("nomina empresa", "income", rules), "N");
  assert.equal(classify("nomina empresa", "expense", rules), null);
  assert.equal(classify("otra cosa", "expense", rules), null);
});

test("cabecera ausente", async () => {
  const res = await parseBankRows([["a", "b"], [1, 2]]);
  assert.equal(res.rows.length, 0); assert.ok(res.errors[0]);
});
