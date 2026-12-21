import '@fontsource/bungee/400.css';
import '@fontsource/space-grotesk/400.css';
import '@fontsource/space-grotesk/700.css';
import '@fontsource/jetbrains-mono/400.css';
import './theme.css';
import './style.css';
import { LEVELS, type Level, type Stage } from './levels';
import { Runner, type RunResult } from './runner';
import { friendly } from './errors';
import { applyTheme, mountThemePicker, readChoice } from './theme';
import type { ElSnap } from './sandbox-core';
import { STYLE_WHITELIST } from './sandbox-core';
import { load, save, exportProgress, importProgress, type Progress } from './progress';

const $ = <T extends HTMLElement>(sel: string) => document.querySelector(sel) as T;
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
};

let P: Progress = load();
const runner = new Runner();
let current: Level = LEVELS[0];
let stage: 'break' | 'fix' = 'break';
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- rich text: `code` spans, no innerHTML ----------
function rich(text: string): DocumentFragment {
  const f = document.createDocumentFragment();
  text.split(/(`[^`]+`)/g).forEach((part) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length > 1) f.append(el('code', 'ic', part.slice(1, -1)));
    else if (part) f.append(document.createTextNode(part));
  });
  return f;
}

// ---------- header stats ----------
function renderStats() {
  const done = LEVELS.filter((l) => P.levels[l.id]?.fixed).length;
  $('#stat-xp').textContent = String(P.xp);
  $('#stat-crashes').textContent = String(P.crashes);
  $('#stat-done').textContent = `${done}/${LEVELS.length}`;
  const bar = $('#bar-fill');
  bar.style.width = `${Math.round((done / LEVELS.length) * 100)}%`;
}

// ---------- level map ----------
function unlocked(l: Level): boolean {
  if (l.n === 1) return true;
  const prev = LEVELS[l.n - 2];
  return !!P.levels[prev.id]?.fixed || !!P.levels[l.id]?.broke;
}

function renderMap() {
  const ol = $('#map');
  ol.replaceChildren();
  for (const l of LEVELS) {
    const li = el('li');
    const b = el('button', 'node');
    const st = P.levels[l.id];
    b.dataset.state = st?.fixed ? 'done' : st?.broke ? 'half' : unlocked(l) ? 'open' : 'locked';
    if (l.id === current.id) b.setAttribute('aria-current', 'step');
    if (l.final) b.classList.add('final');
    b.disabled = !unlocked(l);
    b.append(el('span', 'node-n', l.final ? '★' : String(l.n)), el('span', 'node-t', l.title), el('span', 'node-tag', l.tag));
    b.setAttribute('aria-label', `Nivel ${l.n}: ${l.title}${b.disabled ? ' (bloqueado)' : ''}`);
    b.addEventListener('click', () => openLevel(l));
    li.append(b);
    ol.append(li);
  }
}

// ---------- editor ----------
const editor = () => $<HTMLTextAreaElement>('#code');
function syncGutter() {
  const n = editor().value.split('\n').length;
  const g = $('#gutter');
  if (g.childElementCount !== n) {
    g.replaceChildren(...Array.from({ length: n }, (_, i) => el('span', '', String(i + 1))));
  }
  g.scrollTop = editor().scrollTop;
}
function markLine(line?: number) {
  [...$('#gutter').children].forEach((c, i) => c.classList.toggle('bad', line === i + 1));
}
function setupEditor() {
  const t = editor();
  t.addEventListener('input', () => {
    syncGutter();
    markLine();
    P.code[current.id] = t.value;
    save(P);
  });
  t.addEventListener('scroll', () => ($('#gutter').scrollTop = t.scrollTop));
  t.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      void run();
      return;
    }
    if (e.key === 'Tab' && !e.shiftKey && !e.altKey) {
      // Two spaces. Esc then Tab still leaves the editor (keyboard users).
      if (t.dataset.escaped === '1') {
        t.dataset.escaped = '';
        return;
      }
      e.preventDefault();
      const s = t.selectionStart;
      t.setRangeText('  ', s, t.selectionEnd, 'end');
      t.dispatchEvent(new Event('input'));
    }
    if (e.key === 'Escape') t.dataset.escaped = '1';
  });
}

// ---------- output ----------
function clearOut() {
  $('#console').replaceChildren();
  $('#verdict').replaceChildren();
  $('#verdict').hidden = true;
}
function addLog(level: string, text: string) {
  const c = $('#console');
  const line = el('div', `log log-${level}`, text);
  c.append(line);
  c.scrollTop = c.scrollHeight;
}

function renderPreview(snap: ElSnap[]) {
  const box = $('#preview-stage');
  box.replaceChildren();
  const mk = (s: ElSnap): HTMLElement => {
    const allowed = ['div', 'p', 'h1', 'h2', 'button', 'span', 'ul', 'li', 'input'];
    const tag = (allowed.includes(s.tag) ? s.tag : 'div') as keyof HTMLElementTagNameMap;
    const node = document.createElement(tag) as HTMLElement;
    if (tag === 'input') (node as HTMLInputElement).value = s.value ?? '';
    else node.textContent = s.text;
    for (const [k, v] of Object.entries(s.style)) {
      if (!STYLE_WHITELIST.has(k)) continue;
      if (/url\s*\(|expression|javascript:/i.test(v)) continue;
      (node.style as unknown as Record<string, string>)[k] = v;
    }
    s.classes.slice(0, 5).forEach((c) => /^[\w-]{1,30}$/.test(c) && node.classList.add(`u-${c}`));
    if (s.id) node.dataset.id = s.id;
    if (tag === 'button' && s.id) node.addEventListener('click', () => runner.event('click', s.id));
    if (tag === 'input' && s.id) node.addEventListener('input', () => runner.event('input', s.id, (node as HTMLInputElement).value));
    s.children.forEach((ch) => node.append(mk(ch)));
    return node;
  };
  snap.forEach((s) => box.append(mk(s)));
}

function showError(err: RunResult['error']) {
  if (!err) return;
  const f = friendly(err);
  const card = $('#verdict');
  card.hidden = false;
  card.dataset.tone = 'error';
  card.replaceChildren(
    el('p', 'v-title', `💥 ${f.title}`),
    el('p', 'v-hint', f.hint),
    el('p', 'v-real', `${f.real}${f.line ? ` (línea ${f.line})` : ''}`),
  );
  markLine(f.line);
}

function showWin(st: Stage) {
  const card = $('#verdict');
  card.hidden = false;
  card.dataset.tone = 'win';
  const next = el('button', 'btn btn-go', stage === 'break' ? 'Ahora, arréglalo →' : current.final ? 'Ver el roadmap' : 'Siguiente nivel →');
  next.addEventListener('click', () => {
    if (stage === 'break') setStage('fix');
    else if (current.final) location.href = 'https://kodeboom.pages.dev/';
    else openLevel(LEVELS[current.n]);
  });
  card.replaceChildren(el('p', 'v-title', st.win), next);
  next.focus({ preventScroll: true });
}

function showNudge(text: string) {
  const card = $('#verdict');
  card.hidden = false;
  card.dataset.tone = 'nudge';
  card.replaceChildren(el('p', 'v-title', '🤏 Casi.'), el('p', 'v-hint', text));
}

function boom() {
  if (reduced) return;
  const b = $('#boom-fx');
  b.classList.remove('go');
  void b.offsetWidth;
  b.classList.add('go');
}

function toast(text: string) {
  const t = el('div', 'toast', text);
  t.setAttribute('role', 'status');
  $('#toasts').append(t);
  setTimeout(() => t.remove(), 3200);
}

function award(key: string, text: string) {
  if (P.badges.includes(key)) return;
  P.badges.push(key);
  toast(`🏅 ${text}`);
}

// ---------- run ----------
let running = false;
async function run() {
  if (running) return;
  running = true;
  const btn = $<HTMLButtonElement>('#run');
  btn.disabled = true;
  clearOut();
  markLine();
  const st = stage === 'break' ? current.breakIt : current.fixIt;
  const code = editor().value;
  const r = await runner.run({
    code,
    check: st.check,
    dom: current.dom,
    mock: current.mock,
    onLog: (l) => addLog(l.level, l.text),
    onDom: renderPreview,
    onAsyncError: (e) => {
      showError(e);
      boom();
    },
  });
  if (current.dom) renderPreview(r.dom);
  if (r.error) {
    P.crashes++;
    boom();
    if (P.crashes === 1) award('first', 'Primer crash');
    if (P.crashes === 25) award('25', '25 cosas rotas');
    const k = friendly(r.error).kind;
    if (k === 'timeout') award('loop', 'Bucle infinito domado');
  }
  let passed = false;
  try {
    passed = st.pass(r, code);
  } catch {
    passed = false;
  }
  const rec = (P.levels[current.id] ||= { broke: false, fixed: false });
  if (passed) {
    if (stage === 'break' && !rec.broke) {
      rec.broke = true;
      P.xp += 10;
    }
    if (stage === 'fix' && !rec.fixed) {
      rec.fixed = true;
      P.xp += 25;
      if (current.final) award('final', 'Proyecto final terminado');
      if (LEVELS.every((l) => P.levels[l.id]?.fixed)) award('all', 'JavaScript completado');
    }
    if (r.error && stage === 'break') {
      // Show both: the friendly error AND the win.
      showError(r.error);
      const card = $('#verdict');
      const winP = el('p', 'v-win', `✅ ${st.win}`);
      const next = el('button', 'btn btn-go', 'Ahora, arréglalo →');
      next.addEventListener('click', () => setStage('fix'));
      card.append(winP, next);
      card.dataset.tone = 'broke';
    } else showWin(st);
  } else if (r.error) {
    showError(r.error);
  } else {
    const n = st.nudge?.(r, code);
    showNudge(n ?? (stage === 'break' ? 'Eso no lo ha roto como te pido. Lee el reto otra vez.' : 'Todavía no es lo que pide el reto. Lee el objetivo otra vez.'));
  }
  save(P);
  renderStats();
  renderMap();
  renderStageTabs();
  btn.disabled = false;
  running = false;
}

// ---------- level + stage ----------
function renderStageTabs() {
  const rec = P.levels[current.id];
  const tb = $('#tab-break');
  const tf = $('#tab-fix');
  tb.setAttribute('aria-selected', String(stage === 'break'));
  tf.setAttribute('aria-selected', String(stage === 'fix'));
  tb.dataset.done = String(!!rec?.broke);
  tf.dataset.done = String(!!rec?.fixed);
}

function setStage(s: 'break' | 'fix') {
  stage = s;
  const st = s === 'break' ? current.breakIt : current.fixIt;
  const goal = $('#goal');
  goal.replaceChildren(rich(st.goal));
  renderStageTabs();
  clearOut();
  if (s === 'fix') editor().focus({ preventScroll: true });
}

function openLevel(l: Level) {
  if (!unlocked(l)) return;
  runner.stop();
  current = l;
  P.last = l.id;
  save(P);
  $('#lvl-n').textContent = l.final ? 'FINAL' : `NIVEL ${l.n}`;
  $('#lvl-title').textContent = l.title;
  const learn = $('#learn');
  learn.replaceChildren(...l.learn.map((t) => {
    const li = el('li');
    li.append(rich(t));
    return li;
  }));
  editor().value = P.code[l.id] ?? l.starter;
  syncGutter();
  markLine();
  const pv = $('#preview');
  pv.hidden = !l.dom;
  $('#preview-stage').replaceChildren();
  if (l.dom) {
    // Show the starting page right away.
    renderPreview(l.dom.map((d) => ({ id: d.id, tag: d.tag, text: d.text ?? '', style: d.style ?? {}, classes: [], hasClick: false, children: [] })));
  }
  const rec = P.levels[l.id];
  setStage(rec?.broke && !rec?.fixed ? 'fix' : 'break');
  renderMap();
  document.body.classList.remove('map-open');
  if (location.hash !== `#${l.id}`) history.replaceState(null, '', `#${l.id}`);
}

function resetCode() {
  if (!confirm('¿Volver al código del principio de este nivel?')) return;
  delete P.code[current.id];
  save(P);
  editor().value = current.starter;
  syncGutter();
  clearOut();
}

// ---------- boot ----------
function boot() {
  applyTheme(readChoice(localStorage));
  mountThemePicker($('#theme-host'));
  setupEditor();
  $('#run').addEventListener('click', () => void run());
  $('#reset').addEventListener('click', resetCode);
  $('#tab-break').addEventListener('click', () => setStage('break'));
  $('#tab-fix').addEventListener('click', () => setStage('fix'));
  $('#map-toggle').addEventListener('click', () => document.body.classList.toggle('map-open'));
  $('#export').addEventListener('click', () => {
    const blob = new Blob([exportProgress(P)], { type: 'application/json' });
    const a = el('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'kodeboom-progreso.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  $('#import').addEventListener('click', () => $<HTMLInputElement>('#import-file').click());
  $<HTMLInputElement>('#import-file').addEventListener('change', async (e) => {
    const f = (e.target as HTMLInputElement).files?.[0];
    if (!f || f.size > 200_000) return;
    const p = importProgress(await f.text());
    if (!p) {
      toast('Ese archivo no es un progreso de Kodeboom.');
      return;
    }
    P = p;
    save(P);
    renderStats();
    openLevel(LEVELS.find((l) => l.id === P.last) ?? LEVELS[0]);
    toast('Progreso cargado.');
  });
  renderStats();
  const fromHash = LEVELS.find((l) => `#${l.id}` === location.hash);
  const start = fromHash && unlocked(fromHash) ? fromHash : LEVELS.find((l) => l.id === P.last) ?? LEVELS[0];
  openLevel(start);
}

boot();
