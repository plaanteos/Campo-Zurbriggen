import assert from "node:assert/strict";
import { test } from "node:test";
import { fecha, fechaCorta, fechaInput } from "../src/lib/format.ts";

test("las fechas de comprobantes conservan el día en cualquier zona horaria", () => {
  assert.equal(fecha("2026-01-10"), "10/01/2026");
  assert.equal(fecha("2026-01-10T00:00:00.000Z"), "10/01/2026");
  assert.match(fechaCorta("2026-01-10T00:00:00.000Z"), /^10/);
  assert.equal(fechaInput("2026-01-10T00:00:00.000Z"), "2026-01-10");
  assert.equal(fecha("inválida"), "—");
});
