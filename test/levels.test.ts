import { afterAll, describe, expect, it } from 'vitest';
import { LEVELS, localizeLevels, setCodeMap, tok, textOf } from '../src/levels';
import { PACKS } from '../src/locales';
import { LOCALES } from '../src/i18n';
import { ES_ERRORS, RULES } from '../src/errors';
import { runLocal } from './harness';

// For every level: the starter code runs clean, a typical "break" passes the break
// stage, a correct solution passes the fix stage, and a wrong one does not.
const S: Record<string, { brk: string; fix: string; wrong: string }> = {
  consola: { brk: 'console.log("Hola, mundo);', fix: 'console.log("Hola, Kodeboom");', wrong: 'console.log("hola kodeboom");' },
  variables: {
    brk: 'const vidas = 3;\nvidas = vidas - 1;\nconsole.log("Te quedan", vidas, "vidas");',
    fix: 'let vidas = 3;\nvidas = 0;\nconsole.log("Te quedan", vidas, "vidas");',
    wrong: 'let vidas = 3;\nvidas = vidas - 1;\nconsole.log("Te quedan", vidas, "vidas");',
  },
  tipos: {
    brk: 'const a = "5";\nconst b = 2;\nconsole.log(a + b);',
    fix: 'const a = "5";\nconst b = 2;\nconsole.log(Number(a) + b);',
    wrong: 'const a = 5;\nconst b = 2;\nconsole.log(a + b);',
  },
  condicionales: {
    brk: 'let edad = 15;\nif (edad = 18) {\n  console.log("Tienes 18");\n} else {\n  console.log("No tienes 18");\n}',
    fix: 'function puedeEntrar(edad, entrada) { return edad >= 18 && entrada === true; }',
    wrong: 'function puedeEntrar(edad, entrada) { return edad >= 18 || entrada; }',
  },
  bucles: {
    brk: '', // infinite loop: covered by the timeout unit test (can't run in-process)
    fix: 'for (let i = 2; i <= 20; i += 2) {\n  console.log(i);\n}',
    wrong: 'for (let i = 2; i < 20; i += 2) {\n  console.log(i);\n}',
  },
  funciones: {
    brk: 'function doble(n) {\n  n * 2;\n}\nconsole.log(doble(4));',
    fix: 'function precioFinal(precio, descuento) { return precio - (precio * descuento) / 100; }',
    wrong: 'function precioFinal(precio, descuento) { precio - descuento; }',
  },
  arrays: {
    brk: 'const mochila = ["espada", "poción", "mapa"];\nconsole.log(mochila[10].toUpperCase());',
    fix: 'const mochila = ["espada", "poción", "mapa"];\nconst gritos = mochila.map((c) => c.toUpperCase());',
    wrong: 'const mochila = ["espada", "poción", "mapa"];\nconst gritos = mochila.map((c) => { c.toUpperCase(); });',
  },
  objetos: {
    brk: 'const jugador = { nombre: "Nova", arma: { daño: 7 } };\nconsole.log(jugador.escudo.fuerza);',
    fix: 'const jugador = { nombre: "Nova", arma: { daño: 7 } };\nconst fuerza = jugador.escudo?.fuerza ?? 0;',
    wrong: 'const jugador = { nombre: "Nova", arma: { daño: 7 } };\nconst fuerza = 0;',
  },
  scope: {
    brk: 'if (true) {\n  let secreto = "pizza";\n}\nconsole.log(secreto);',
    fix: 'function crearContador() { let n = 0; return () => { n++; return n; }; }',
    wrong: 'let n = 0;\nfunction crearContador() { return () => { n++; return n; }; }',
  },
  dom: {
    brk: 'const titulo = document.getElementById("tiutlo");\ntitulo.textContent = "¡Rómpelo!";',
    fix: 'const titulo = document.getElementById("titulo");\ntitulo.textContent = "¡Rómpelo!";\nconst lista = document.getElementById("lista");\nfor (const c of ["a", "b", "c"]) { const li = document.createElement("li"); li.textContent = c; lista.appendChild(li); }',
    wrong: 'const titulo = document.getElementById("titulo");\ntitulo.textContent = "¡Rómpelo!";\nconst lista = document.getElementById("lista");\nlista.textContent = "a b c";',
  },
  eventos: {
    brk: 'const boton = document.getElementById("boton");\nlet clics = 0;\nfunction sumar() { clics++; }\nboton.addEventListener("click", sumar());',
    fix: 'const boton = document.getElementById("boton");\nconst contador = document.getElementById("contador");\nlet clics = 0;\nfunction sumar() { clics++; contador.textContent = clics >= 5 ? "¡BOOM!" : clics; }\nboton.addEventListener("click", sumar);',
    wrong: 'const boton = document.getElementById("boton");\nconst contador = document.getElementById("contador");\nlet clics = 0;\nfunction sumar() { clics++; contador.textContent = clics; }\nboton.addEventListener("click", sumar);',
  },
  async: {
    brk: 'async function cargar() {\n  const respuesta = fetch("/api/jugador");\n  const datos = await respuesta.json();\n  console.log(datos.nombre);\n}\nawait cargar();',
    fix: 'async function cargar() {\n  const r = await fetch("/api/jugador");\n  const d = await r.json();\n  console.log(d.nombre);\n  try { await fetch("/api/roto"); } catch (e) { console.log("Sin conexión"); }\n}\nawait cargar();',
    wrong: 'async function cargar() {\n  const r = await fetch("/api/jugador");\n  const d = await r.json();\n  console.log(d.nombre);\n}\nawait cargar();',
  },
  proyecto: {
    brk: 'boom.addEventListener("click", nada);',
    fix: `const puntosEl = document.getElementById("puntos");
const boom = document.getElementById("boom");
const mejora = document.getElementById("mejora");
const historial = document.getElementById("historial");
const juego = { puntos: 0, porClic: 1, mejoras: [] };
function pintar() { puntosEl.textContent = juego.puntos; }
boom.addEventListener("click", () => { juego.puntos += juego.porClic; pintar(); });
mejora.addEventListener("click", () => {
  if (juego.puntos >= 10) {
    juego.puntos -= 10; juego.porClic *= 2; juego.mejoras.push(juego.porClic);
    const li = document.createElement("li"); li.textContent = "x" + juego.porClic; historial.appendChild(li);
    pintar();
  }
});`,
    wrong: `const puntosEl = document.getElementById("puntos");
let puntos = 0;
document.getElementById("boom").addEventListener("click", () => { puntos++; puntosEl.textContent = puntos; });
document.getElementById("mejora").addEventListener("click", () => { puntos -= 10; puntosEl.textContent = puntos; });`,
  },
};

describe('levels', () => {
  it('has a solution set for every level and unique ids', () => {
    expect(new Set(LEVELS.map((l) => l.id)).size).toBe(LEVELS.length);
    for (const l of LEVELS) expect(S[l.id], l.id).toBeTruthy();
    expect(LEVELS.map((l) => l.n)).toEqual(LEVELS.map((_, i) => i + 1));
  });

  for (const l of LEVELS) {
    describe(`${l.n}. ${l.id}`, () => {
      it('starter code runs without crashing', async () => {
        const r = await runLocal(l, l.starter, 'break');
        expect(r.error, JSON.stringify(r.error)).toBeUndefined();
      });
      it('starter code does NOT already pass the break stage', async () => {
        const r = await runLocal(l, l.starter, 'break');
        if (l.final) return; // final warm-up needs any error
        expect(l.breakIt.pass(r, l.starter)).toBe(false);
      });
      if (S[l.id].brk) {
        it('a typical break passes the break stage', async () => {
          const r = await runLocal(l, S[l.id].brk, 'break');
          expect(l.breakIt.pass(r, S[l.id].brk), JSON.stringify(r)).toBe(true);
        });
      }
      it('a correct solution passes the fix stage', async () => {
        const r = await runLocal(l, S[l.id].fix, 'fix');
        expect(l.fixIt.pass(r, S[l.id].fix), JSON.stringify(r)).toBe(true);
      });
      it('a wrong solution does not pass the fix stage', async () => {
        const r = await runLocal(l, S[l.id].wrong, 'fix');
        expect(l.fixIt.pass(r, S[l.id].wrong), JSON.stringify(r)).toBe(false);
      });
      it('the untouched starter does not pass the fix stage', async () => {
        const r = await runLocal(l, l.starter, 'fix');
        expect(l.fixIt.pass(r, l.starter)).toBe(false);
      });
    });
  }
});

// Every UI language: same keys as Spanish, same {placeholders}, and every level still
// solvable once its code words are translated (solutions go through the same map).
const ph = (x: string) => (x.match(/\{\w+\}/g) ?? []).sort().join();
for (const { id } of LOCALES) {
  describe(`locale ${id}`, () => {
    const pk = PACKS[id];
    it('has every UI key with the same placeholders', () => {
      const es = PACKS.es.ui as Record<string, unknown>;
      const ui = pk.ui as Record<string, unknown>;
      for (const [k, v] of Object.entries(es)) {
        expect(ui[k], `${id}.ui.${k}`).toBeTruthy();
        if (typeof v === 'string') expect(ph(ui[k] as string), `${id}.ui.${k}`).toBe(ph(v));
      }
    });
    it('has every error text with the same placeholders', () => {
      for (const kind of [...RULES.map((r) => r.kind), 'unknown']) {
        for (const [k, v] of Object.entries(ES_ERRORS[kind])) {
          expect(pk.errors[kind]?.[k], `${id}.errors.${kind}.${k}`).toBeTruthy();
          expect(ph(pk.errors[kind][k]), `${id}.errors.${kind}.${k}`).toBe(ph(v));
        }
      }
    });
    it('has text for every level, nudges included', () => {
      if (!pk.levels) return;
      for (const l of LEVELS) {
        const es = textOf(l);
        const t = pk.levels[l.id];
        expect(t, `${id} ${l.id}`).toBeTruthy();
        expect(t.learn.length, `${id} ${l.id} learn`).toBe(es.learn.length);
        for (const k of ['breakNudges', 'fixNudges'] as const) {
          expect(t[k]?.length ?? 0, `${id} ${l.id} ${k}`).toBe(es[k]?.length ?? 0);
          es[k]?.forEach((n, i) => expect(ph(t[k]![i]), `${id} ${l.id} ${k}[${i}]`).toBe(ph(n)));
        }
        for (const k of ['title', 'tag', 'breakGoal', 'breakWin', 'fixGoal', 'fixWin'] as const) expect(t[k], `${id} ${l.id} ${k}`).toBeTruthy();
      }
    });
    if (id === 'es') return;
    const LV = () => localizeLevels(pk.levels, pk.code);
    for (const l0 of LEVELS) {
      it(`${l0.id}: starter runs, solutions pass in ${id}`, async () => {
        const l = LV().find((x) => x.id === l0.id)!;
        setCodeMap(pk.code);
        const r0 = await runLocal(l, l.starter, 'break');
        expect(r0.error, `${id} ${l.id} starter ${JSON.stringify(r0.error)}`).toBeUndefined();
        if (!l.final) expect(l.breakIt.pass(r0, l.starter)).toBe(false);
        const { brk, fix, wrong } = S[l.id];
        if (brk) {
          const r = await runLocal(l, tok(brk), 'break');
          expect(l.breakIt.pass(r, tok(brk)), `${id} ${l.id} brk ${JSON.stringify(r)}`).toBe(true);
        }
        const rf = await runLocal(l, tok(fix), 'fix');
        expect(l.fixIt.pass(rf, tok(fix)), `${id} ${l.id} fix ${JSON.stringify(rf)}`).toBe(true);
        const rw = await runLocal(l, tok(wrong), 'fix');
        expect(l.fixIt.pass(rw, tok(wrong)), `${id} ${l.id} wrong`).toBe(false);
      });
    }
    afterAll(() => setCodeMap({}));
  });
}
