import { describe, expect, it } from 'vitest';
import { LEVELS } from '../src/levels';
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
