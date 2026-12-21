// The course. Each level: working code -> break it on purpose -> fix it / build something.
import type { RunResult } from './runner';
import type { ElSpec } from './sandbox-core';
import { hasAssignInIf, stripComments } from './sandbox-core';
import { friendly } from './errors';

export interface Stage {
  goal: string; // what to do, colega voice
  check?: string; // JS run after the learner's code, same scope; its return value lands in result.check
  pass: (r: RunResult, code: string) => boolean;
  win: string; // message when passed
  nudge?: (r: RunResult, code: string) => Nudge; // optional extra hint when not passed: index into `nudges`
  nudges?: string[]; // the hint texts (Spanish source; translated in locales/)
}
export type Nudge = { i: number; v?: Record<string, string | number> } | null;
const N = (i: number, v?: Record<string, string | number>): Nudge => ({ i, v });

// ---- code words per language ----
// Starter code, checks, DOM and mock data use Spanish words. Each language maps them
// (e.g. mochila -> backpack) so the code reads naturally. W() translates literals the
// checks compare against, tok() translates whole code strings. Same map both ways, so
// a level stays solvable whatever the map contains.
let CODE: Record<string, string> = {};
let CODE_RE: RegExp | null = null;
export function setCodeMap(map: Record<string, string>): void {
  CODE = map;
  const keys = Object.keys(map).sort((a, b) => b.length - a.length).map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  CODE_RE = keys.length ? new RegExp(`(?<![\\p{L}\\p{N}_$])(?:${keys.join('|')})(?![\\p{L}\\p{N}_$])`, 'gu') : null;
}
export const W = (s: string): string => CODE[s] ?? s;
export const tok = (s: string): string => (CODE_RE ? s.replace(CODE_RE, (m) => CODE[m] ?? m) : s);

export interface Level {
  id: string;
  n: number;
  title: string;
  tag: string; // 1-3 word topic
  learn: string[]; // tiny explainer, 2-4 short lines (may include `code`)
  starter: string;
  breakIt: Stage;
  fixIt: Stage;
  dom?: ElSpec[];
  mock?: Record<string, unknown>;
  final?: boolean;
}

const kind = (r: RunResult) => (r.error ? friendly(r.error).kind : null);
const ok = (r: RunResult) => !r.error;
const logs = (r: RunResult) => r.logs.map((l) => l.text.trim());
const has = (r: RunResult, t: string) => logs(r).includes(t);
const lastLog = (r: RunResult) => logs(r).at(-1);
const chk = <T = Record<string, unknown>>(r: RunResult) => (r.check ?? {}) as T;
const code0 = (c: string) => stripComments(c);
export const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export const LEVELS: Level[] = [
  {
    id: 'consola',
    n: 1,
    title: 'Habla, máquina',
    tag: 'console.log',
    learn: [
      '`console.log()` es tu megáfono: lo que metas dentro sale abajo, en la consola.',
      'Los textos van entre comillas: `"hola"`. Si abres unas comillas, las cierras.',
    ],
    starter: 'console.log("Hola, mundo");\n',
    breakIt: {
      goal: 'Rómpelo: borra las comillas del final de "Hola, mundo" y dale a Ejecutar.',
      pass: (r) => kind(r) === 'unclosed-string' || kind(r) === 'missing-paren' || kind(r) === 'unexpected-token',
      win: '¡Primer crash! Así se ve un error de comillas. Ya no te va a asustar.',
    },
    fixIt: {
      goal: 'Arréglalo y haz que la consola diga exactamente: Hola, Kodeboom',
      pass: (r) => ok(r) && has(r, W('Hola, Kodeboom')),
      win: 'Funciona. Acabas de escribir tu primer programa.',
      nudge: (r) => (ok(r) ? N(0) : null),
      nudges: ['Casi. Tiene que salir justo: Hola, Kodeboom (con la coma y la K mayúscula).'],
    },
  },
  {
    id: 'variables',
    n: 2,
    title: 'Cajas con nombre',
    tag: 'let y const',
    learn: [
      'Una variable es una caja con nombre: `let vidas = 3;`',
      '`let` se puede cambiar. `const` no: es para siempre.',
    ],
    starter: 'let vidas = 3;\nvidas = vidas - 1;\nconsole.log("Te quedan", vidas, "vidas");\n',
    breakIt: {
      goal: 'Rómpelo: cambia `let` por `const` en la primera línea y ejecuta.',
      pass: (r) => kind(r) === 'const-reassign',
      win: 'Boom. Una const no se cambia nunca. Ahora sabes cuándo usar cada una.',
    },
    fixIt: {
      goal: 'Arréglalo y quítale todas las vidas: la consola tiene que acabar diciendo "Te quedan 0 vidas".',
      pass: (r) => ok(r) && lastLog(r) === W('Te quedan 0 vidas'),
      win: 'Game over, pero del bueno. Has cambiado una variable a tu gusto.',
      nudge: () => N(0),
      nudges: ['Pista: resta más vidas, o pon vidas = 0 antes del console.log.'],
    },
  },
  {
    id: 'tipos',
    n: 3,
    title: '5 + 2 = 52',
    tag: 'tipos',
    learn: [
      'Hay números (`5`) y textos (`"5"`). Parecen iguales, pero no lo son.',
      'Texto + número pega en vez de sumar: `"5" + 2` da `"52"`.',
      '`Number("5")` convierte el texto en número. Y compara con `===`, que mira también el tipo.',
    ],
    starter: 'const a = 5;\nconst b = 2;\nconsole.log(a + b);\n',
    breakIt: {
      goal: 'Rómpelo sin que pete: pon el 5 entre comillas y haz que la suma dé 52.',
      pass: (r) => ok(r) && has(r, '52'),
      win: 'Ni un error y aun así está mal. Esos son los bugs más traicioneros.',
    },
    fixIt: {
      goal: 'Deja el "5" como texto, pero haz que salga 7 usando Number().',
      check: 'return { tipoA: typeof a };',
      pass: (r, c) => ok(r) && lastLog(r) === '7' && chk<{ tipoA: string }>(r).tipoA === 'string' && /Number\s*\(|parseInt\s*\(|parseFloat\s*\(/.test(code0(c)),
      win: 'Has domado los tipos. 5 + 2 vuelve a ser 7.',
      nudge: (r) => (chk<{ tipoA?: string }>(r).tipoA === 'number' ? N(0) : N(1)),
      nudges: ['Tramposo 😄 El 5 tiene que seguir entre comillas. Convierte con Number(a).', 'Pista: console.log(Number(a) + b);'],
    },
  },
  {
    id: 'condicionales',
    n: 4,
    title: 'Si pasa esto...',
    tag: 'if / else',
    learn: [
      '`if (condición) { ... } else { ... }` elige un camino.',
      '`=` guarda un valor. `===` compara. Confundirlos no da error, solo mentiras.',
      '`&&` es "y", `||` es "o". `0`, `""`, `null` y `undefined` cuentan como falso.',
    ],
    starter: 'let edad = 15;\n\nif (edad === 18) {\n  console.log("Tienes 18");\n} else {\n  console.log("No tienes 18");\n}\n',
    breakIt: {
      goal: 'Rómpelo: cambia `===` por un solo `=` y mira qué dice con edad 15.',
      pass: (r, c) => ok(r) && hasAssignInIf(c) && has(r, W('Tienes 18')),
      win: 'Te ha mentido sin pestañear: has GUARDADO 18 en vez de comparar. Bug silencioso desbloqueado.',
    },
    fixIt: {
      goal: 'Crea una función `puedeEntrar(edad, entrada)` que devuelva true solo si edad >= 18 Y entrada es true.',
      check: 'return { a: puedeEntrar(18, true), b: puedeEntrar(17, true), c: puedeEntrar(30, false), d: puedeEntrar(40, true) };',
      pass: (r) => ok(r) && same(r.check, { a: true, b: false, c: false, d: true }),
      win: 'Portero contratado. Ya manejas if, comparaciones y &&.',
      nudge: (r) => (kind(r) === 'not-defined' ? null : N(0)),
      nudges: ['Pista: function puedeEntrar(edad, entrada) { return edad >= 18 && entrada === true; }'],
    },
  },
  {
    id: 'bucles',
    n: 5,
    title: 'Otra vez. Y otra.',
    tag: 'for / while',
    learn: [
      'Un bucle repite: `for (let i = 1; i <= 5; i++) { ... }`',
      'Si la condición nunca es falsa, gira para siempre.',
      'Y si te pasas o te quedas corto por uno, no pete: solo sale mal.',
    ],
    starter: 'for (let i = 1; i <= 5; i++) {\n  console.log(i);\n}\n',
    breakIt: {
      goal: 'Rómpelo: cambia `i++` por `i--` y crea un bucle infinito. Tranquilo, yo lo paro.',
      pass: (r) => kind(r) === 'timeout',
      win: 'Bucle infinito domado. Lo he parado antes de que se coma tu navegador.',
    },
    fixIt: {
      goal: 'Haz que salgan los números pares del 2 al 20 (2, 4, 6... 20), uno por línea. Ni uno más, ni uno menos.',
      pass: (r, c) => ok(r) && same(logs(r), ['2', '4', '6', '8', '10', '12', '14', '16', '18', '20']) && /\b(for|while)\b/.test(code0(c)),
      win: 'Exacto. Ni un número de más. El error de "uno de más" ya no te pilla.',
      nudge: (r) => (ok(r) ? N(0, { n: r.logs.length }) : null),
      nudges: ['Salen {n} líneas. Tienen que ser 10: del 2 al 20 de dos en dos.'],
    },
  },
  {
    id: 'funciones',
    n: 6,
    title: 'Máquinas pequeñas',
    tag: 'funciones',
    learn: [
      'Una función es una máquina: le das cosas y te devuelve algo con `return`.',
      'Sin `return` te devuelve `undefined`, o sea, nada.',
      'Y si llamas a una función y no guardas lo que devuelve, se pierde.',
    ],
    starter: 'function doble(n) {\n  return n * 2;\n}\n\nconsole.log(doble(4));\n',
    breakIt: {
      goal: 'Rómpelo: borra la palabra `return` y ejecuta.',
      pass: (r) => ok(r) && has(r, 'undefined'),
      win: 'La máquina hace la cuenta pero no te la da. undefined es "no me has devuelto nada".',
    },
    fixIt: {
      goal: 'Crea `precioFinal(precio, descuento)` que devuelva el precio con el descuento en %. Ej: precioFinal(100, 20) da 80.',
      check: 'return [precioFinal(100, 20), precioFinal(50, 0), precioFinal(80, 50), precioFinal(10, 100)];',
      pass: (r) => ok(r) && same(r.check, [80, 50, 40, 0]),
      win: 'Máquina de rebajas funcionando. Black Friday te debe una.',
      nudge: () => N(0),
      nudges: ['Pista: return precio - precio * descuento / 100;'],
    },
  },
  {
    id: 'arrays',
    n: 7,
    title: 'La mochila',
    tag: 'arrays',
    learn: [
      'Un array es una lista: `["espada", "poción"]`. Se empieza a contar en 0.',
      'Si pides una posición que no existe, te da `undefined`.',
      '`.map()` crea una lista NUEVA transformando cada cosa. `.push()` cambia la que ya tienes.',
    ],
    starter: 'const mochila = ["espada", "poción", "mapa"];\n\nconsole.log(mochila[0].toUpperCase());\n',
    breakIt: {
      goal: 'Rómpelo: cambia el 0 por un 10. En la mochila solo hay 3 cosas.',
      pass: (r) => kind(r) === 'read-of-nothing',
      win: 'Has buscado en la taquilla 10 y solo hay 3. undefined no tiene .toUpperCase().',
    },
    fixIt: {
      goal: 'Crea `gritos` con .map(): las mismas cosas en MAYÚSCULAS. La mochila original no se toca.',
      check: 'return { _g: typeof gritos === "undefined" ? null : gritos, _m: mochila };',
      pass: (r, c) => ok(r) && same(chk(r), { _g: ['ESPADA', 'POCIÓN', 'MAPA'].map(W), _m: ['espada', 'poción', 'mapa'].map(W) }) && /\.map\s*\(/.test(code0(c)),
      win: 'Lista nueva, original intacta. Así trabajan los pros.',
      nudge: (r) => (Array.isArray(chk<{ _g?: unknown }>(r)._g) && chk<{ _g: unknown[] }>(r)._g.some((x) => x === null || x === undefined) ? N(0) : N(1)),
      nudges: ['¿Te sale undefined dentro? Dentro del map necesitas return (o una flecha sin llaves).', 'Pista: const gritos = mochila.map(cosa => cosa.toUpperCase());'],
    },
  },
  {
    id: 'objetos',
    n: 8,
    title: 'Fichas de personaje',
    tag: 'objetos',
    learn: [
      'Un objeto guarda cosas con nombre: `{ nombre: "Nova", nivel: 3 }`.',
      'Se lee con punto: `jugador.nombre`. Y se puede encadenar: `jugador.arma.daño`.',
      '`?.` pregunta "¿existe?" antes de abrir, y `??` pone un valor por defecto.',
    ],
    starter: 'const jugador = {\n  nombre: "Nova",\n  nivel: 3,\n  arma: { nombre: "láser", daño: 7 },\n};\n\nconsole.log(jugador.arma.daño);\n',
    breakIt: {
      goal: 'Rómpelo: en el console.log cambia `arma.daño` por `escudo.fuerza`. Nova no tiene escudo.',
      pass: (r) => kind(r) === 'read-of-nothing',
      win: 'Has abierto una caja que no existe. El error más famoso de JavaScript, desbloqueado.',
    },
    fixIt: {
      goal: 'Crea `const fuerza` con la fuerza del escudo, usando ?. y ?? para que valga 0 si no hay escudo.',
      check: 'return { _f: fuerza };',
      pass: (r, c) => ok(r) && same(chk(r), { _f: 0 }) && /\?\./.test(code0(c)) && /\?\?/.test(code0(c)),
      win: 'Código a prueba de cajas vacías. Esto te va a salvar la vida mil veces.',
      nudge: () => N(0),
      nudges: ['Pista: const fuerza = jugador.escudo?.fuerza ?? 0;'],
    },
  },
  {
    id: 'scope',
    n: 9,
    title: 'Lo que pasa en las llaves...',
    tag: 'scope',
    learn: [
      'Una variable creada dentro de `{ }` solo existe dentro.',
      'Una función recuerda las variables de donde nació. Eso es un closure.',
    ],
    starter: 'if (true) {\n  let secreto = "pizza";\n  console.log(secreto);\n}\n',
    breakIt: {
      goal: 'Rómpelo: copia `console.log(secreto);` y pégalo FUERA de las llaves, al final.',
      pass: (r) => kind(r) === 'not-defined',
      win: 'Lo que pasa en las llaves, se queda en las llaves.',
    },
    fixIt: {
      goal: 'Crea `crearContador()` que devuelva una función. Cada vez que la llames, suma 1 y devuelve la cuenta.',
      check: 'const a = crearContador(); const b = crearContador(); return [a(), a(), a(), b()];',
      pass: (r) => ok(r) && same(r.check, [1, 2, 3, 1]),
      win: 'Cada contador recuerda su cuenta. Has hecho tu primer closure.',
      nudge: () => N(0),
      nudges: ['Pista: function crearContador() { let n = 0; return () => { n++; return n; }; }'],
    },
  },
  {
    id: 'dom',
    n: 10,
    title: 'Toca la página',
    tag: 'DOM',
    learn: [
      '`document.getElementById("id")` agarra un trozo de la página.',
      'Con `.textContent` cambias su texto y con `.style` su aspecto.',
      'Si el id no existe, te da `null`.',
    ],
    dom: [
      { id: 'titulo', tag: 'h1', text: 'Hola' },
      { id: 'lista', tag: 'ul' },
    ],
    starter: 'const titulo = document.getElementById("titulo");\ntitulo.textContent = "¡Rómpelo!";\ntitulo.style.color = "tomato";\n',
    breakIt: {
      goal: 'Rómpelo: escribe mal el id, por ejemplo "tiutlo".',
      pass: (r) => kind(r) === 'set-of-nothing' || kind(r) === 'read-of-nothing',
      win: 'getElementById te ha dado null porque ese id no existe. Ahora sabes qué mirar.',
    },
    fixIt: {
      goal: 'Arregla el id y, además, mete 3 cosas en la lista (#lista) con un bucle, createElement("li") y appendChild.',
      check: 'const l = document.getElementById("lista"); return { n: l ? l.children.length : -1, t: document.getElementById("titulo")?.textContent };',
      pass: (r, c) => ok(r) && chk<{ n: number }>(r).n === 3 && chk<{ t: string }>(r).t !== W('Hola') && /createElement/.test(code0(c)) && /appendChild|append\s*\(/.test(code0(c)),
      win: 'Has construido trozos de página con código. Esto es lo que hace cualquier web.',
      nudge: () => N(0),
      nudges: ['Pista: for (const cosa of ["a","b","c"]) { const li = document.createElement("li"); li.textContent = cosa; lista.appendChild(li); }'],
    },
  },
  {
    id: 'eventos',
    n: 11,
    title: 'Botones que hacen cosas',
    tag: 'eventos',
    learn: [
      '`boton.addEventListener("click", funcion)` = "cuando pulsen, haz esto".',
      'Se pasa la función, SIN paréntesis. Con paréntesis la ejecutas ya.',
    ],
    dom: [
      { id: 'contador', tag: 'h1', text: '0' },
      { id: 'boton', tag: 'button', text: 'Púlsame' },
    ],
    starter:
      'const boton = document.getElementById("boton");\nconst contador = document.getElementById("contador");\nlet clics = 0;\n\nfunction sumar() {\n  clics++;\n  contador.textContent = clics;\n}\n\nboton.addEventListener("click", sumar);\n',
    breakIt: {
      goal: 'Primero pulsa el botón de la vista previa. Luego rómpelo: escribe `sumar()` en vez de `sumar` en la última línea.',
      pass: (r) => kind(r) === 'listener-not-fn',
      win: 'Le habías dado el resultado, no la función. Error clásico, ya es tuyo.',
    },
    fixIt: {
      goal: 'Arréglalo y haz que al llegar a 5 clics el contador diga "¡BOOM!" en vez del número.',
      check:
        'const b = document.getElementById("boton"); const out = []; for (let i = 0; i < 6; i++) { b.listeners.click?.forEach(f => f({ type: "click", target: b })); out.push(document.getElementById("contador").textContent); } return out;',
      pass: (r) => ok(r) && Array.isArray(r.check) && (r.check as string[])[3] === '4' && (r.check as string[])[4] === W('¡BOOM!'),
      win: '¡BOOM! Has hecho una página que reacciona a la gente.',
      nudge: () => N(0),
      nudges: ['Pista: dentro de sumar, if (clics >= 5) { contador.textContent = "¡BOOM!"; } else { contador.textContent = clics; }'],
    },
  },
  {
    id: 'async',
    n: 12,
    title: 'Espera un momento',
    tag: 'async / await',
    learn: [
      'Pedir datos tarda. `fetch()` te da una promesa, como el ticket del bar.',
      '`await` espera al café de verdad. Solo funciona dentro de una función `async`.',
      'Si algo falla, `try { } catch (e) { }` lo pilla sin que pete todo.',
    ],
    mock: {
      '/api/jugador': { nombre: 'Nova', puntos: 1200 },
      '/api/ranking': [
        { nombre: 'Nova', puntos: 1200 },
        { nombre: 'Byte', puntos: 900 },
      ],
    },
    starter:
      'async function cargar() {\n  const respuesta = await fetch("/api/jugador");\n  const datos = await respuesta.json();\n  console.log(datos.nombre);\n}\n\ncargar();\n',
    breakIt: {
      goal: 'Rómpelo: borra el `await` de la línea del fetch.',
      pass: (r) => kind(r) === 'not-a-function' || kind(r) === 'read-of-nothing',
      win: 'Sin await tenías el ticket, no el café. Por eso .json no existía.',
    },
    fixIt: {
      goal: 'Arréglalo y añade otra carga de "/api/roto" (que falla) dentro de un try/catch que escriba "Sin conexión" en la consola.',
      pass: (r, c) => ok(r) && has(r, W('Nova')) && has(r, W('Sin conexión')) && /\btry\b/.test(code0(c)) && /\bcatch\b/.test(code0(c)),
      win: 'Has manejado internet de verdad: esperar, y no petar cuando falla.',
      nudge: () => N(0),
      nudges: ['Pista: try { await fetch("/api/roto"); } catch (e) { console.log("Sin conexión"); }'],
    },
  },
  {
    id: 'proyecto',
    n: 13,
    final: true,
    title: 'Proyecto final: Boom Clicker',
    tag: 'todo junto',
    learn: [
      'Ahora tú solo. Usa todo: variables, funciones, if, arrays u objetos, eventos y DOM.',
      'Haz un clicker: cada BOOM suma puntos. La mejora cuesta 10 y duplica lo que ganas por clic.',
      'Lo compruebo pulsando yo los botones. Luego, decóralo como quieras.',
    ],
    dom: [
      { id: 'puntos', tag: 'h1', text: '0' },
      { id: 'boom', tag: 'button', text: '💥 BOOM' },
      { id: 'mejora', tag: 'button', text: 'Mejora (10)' },
      { id: 'historial', tag: 'ul' },
    ],
    starter:
      '// Tu juego. Algunas piezas para empezar:\nconst puntosEl = document.getElementById("puntos");\nconst boom = document.getElementById("boom");\nconst mejora = document.getElementById("mejora");\nconst historial = document.getElementById("historial");\n\nlet puntos = 0;\n\n// 1. Al pulsar BOOM, suma puntos y enséñalos en #puntos\n// 2. Al pulsar Mejora: si tienes 10 o más, resta 10 y duplica los puntos por clic\n// 3. Apunta cada mejora en #historial con un <li>\n',
    breakIt: {
      goal: 'Calentamiento: rómpelo como quieras y lee el error. Cualquier error vale.',
      pass: (r) => !!r.error,
      win: 'Roto con estilo. Ahora a construir.',
    },
    fixIt: {
      goal: 'Construye el juego: 10 BOOM dan 10 puntos, la Mejora resta 10 y luego cada BOOM da 2. Cada mejora añade un <li> al historial.',
      check: `const fire = (id, n) => { const e = document.getElementById(id); for (let i = 0; i < n; i++) e.listeners.click?.forEach(f => f({ type: "click", target: e })); };
const num = () => Number(String(document.getElementById("puntos").textContent).replace(/[^0-9-]/g, ""));
fire("boom", 10); const a = num();
fire("mejora", 1); const b = num();
fire("boom", 3); const c = num();
fire("mejora", 1); const d = num();
const h = document.getElementById("historial").children.length;
return { a, b, c, d, h };`,
      pass: (r) => ok(r) && same(r.check, { a: 10, b: 0, c: 6, d: 6, h: 1 }),
      win: '¡JUEGO TERMINADO! Lo has construido tú, de cero. Ya sabes JavaScript de verdad.',
      nudge: (r) => {
        const k = chk<{ a?: number; b?: number; c?: number; d?: number; h?: number }>(r);
        if (!ok(r)) return null;
        if (k.a !== 10) return N(0, { n: String(k.a) });
        if (k.b !== 0) return N(1, { n: String(k.b) });
        if (k.c !== 6) return N(2, { n: String(k.c) });
        if (k.d !== 6) return N(3);
        if (k.h !== 1) return N(4, { n: String(k.h) });
        return null;
      },
      nudges: [
        'Tras 10 BOOM tengo {n} puntos. Deberían ser 10.',
        'Tras la mejora tengo {n}. Tiene que restar 10.',
        'Tras 3 BOOM mejorados tengo {n}. Con la mejora cada BOOM vale 2, así que 6.',
        'Con 6 puntos la mejora no se puede comprar: no debería restar nada.',
        'En el historial hay {n} cosas. Debería haber 1: solo una mejora salió bien.',
      ],
    },
  },
];

// ---- translation overlay ----
export interface LevelText {
  title: string;
  tag: string;
  learn: string[];
  breakGoal: string;
  breakWin: string;
  fixGoal: string;
  fixWin: string;
  breakNudges?: string[];
  fixNudges?: string[];
}
export type LevelsPack = Record<string, LevelText>;

export function textOf(l: Level): LevelText {
  return {
    title: l.title, tag: l.tag, learn: l.learn,
    breakGoal: l.breakIt.goal, breakWin: l.breakIt.win, fixGoal: l.fixIt.goal, fixWin: l.fixIt.win,
    ...(l.breakIt.nudges ? { breakNudges: l.breakIt.nudges } : {}),
    ...(l.fixIt.nudges ? { fixNudges: l.fixIt.nudges } : {}),
  };
}

// Levels in another language: text from the pack, code words from the map.
export function localizeLevels(pack: LevelsPack | null, code: Record<string, string>): Level[] {
  setCodeMap(code);
  const tj = <T>(x: T): T => JSON.parse(tok(JSON.stringify(x))) as T;
  return LEVELS.map((l) => {
    const t = pack?.[l.id] ?? textOf(l);
    return {
      ...l,
      title: t.title, tag: t.tag, learn: t.learn,
      starter: tok(l.starter),
      dom: l.dom && tj(l.dom),
      mock: l.mock && tj(l.mock),
      breakIt: { ...l.breakIt, goal: t.breakGoal, win: t.breakWin, check: l.breakIt.check && tok(l.breakIt.check), nudges: t.breakNudges ?? l.breakIt.nudges },
      fixIt: { ...l.fixIt, goal: t.fixGoal, win: t.fixWin, check: l.fixIt.check && tok(l.fixIt.check), nudges: t.fixNudges ?? l.fixIt.nudges },
    };
  });
}

export function nudgeText(st: Stage, n: Nudge): string | null {
  if (!n) return null;
  const s = st.nudges?.[n.i];
  return s ? s.replace(/\{(\w+)\}/g, (m, k: string) => (n.v && k in n.v ? String(n.v[k]) : m)) : null;
}
