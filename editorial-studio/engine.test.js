const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const engine = require("./engine.js");

test("normalización conserva la eñe y rechaza duplicados", () => {
  assert.equal(engine.normalize("Año fiscal"), "AÑOFISCAL");
  assert.throws(() => engine.parse("ACCIÓN|a\nACCION|b"));
});

test("crucigrama de ejemplo conecta todas las entradas y conserva letras", () => {
  const html = fs.readFileSync(__dirname + "/index.html", "utf8");
  const entries = engine.parse(html.match(/<textarea[^>]*>([\s\S]*?)<\/textarea>/)[1]);
  const result = engine.crossword(entries, 15, 100);
  assert.deepEqual(result.missing, []);
  for (const p of result.placed) {
    for (let k = 0; k < p.word.length; k++) {
      assert.equal(result.grid[p.r + (p.d === 1 ? k : 0)][p.c + (p.d === 0 ? k : 0)], p.word[k]);
    }
  }
});

test("sopa contiene cada palabra en sus coordenadas", () => {
  const entries = engine.parse("BONO|a\nLIQUIDEZ|b\nCAPITAL|c\nDEUDA|d");
  const result = engine.wordSearch(entries, 15, 10);
  assert.deepEqual(result.missing, []);
  for (const p of result.placed) {
    assert.equal(Array.from(p.word, (_, k) => result.grid[p.r+p.dr*k][p.c+p.dc*k]).join(""), p.word);
  }
});

test("una palabra demasiado larga se informa como pendiente", () => {
  const result = engine.crossword(engine.parse("BONO|a\nEXTRALARGUISIMAPALABRA|b"), 11, 10);
  assert.deepEqual(result.missing, ["EXTRALARGUISIMAPALABRA"]);
});
