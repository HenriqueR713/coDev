const LANGS = {
  c: { name: 'C', monaco: 'c', worker: '/workers/c.worker.js', sample:
`#include <stdio.h>

int main(void) {
    char nome[50];
    printf("Qual é o seu nome? ");
    scanf("%49s", nome);
    printf("Olá, %s!\\n", nome);
    return 0;
}
` },
  py: { name: 'Python', monaco: 'python', worker: '/workers/py.worker.js', sample:
`nome = input("Qual é o seu nome? ")
print(f"Olá, {nome}!")
` },
  js: { name: 'JavaScript', monaco: 'javascript', worker: '/workers/js.worker.js', sample:
`// Use prompt("texto") para ler uma linha do terminal.
const nome = prompt("Qual é o seu nome? ");
console.log("Olá, " + nome + "!");
` },
};
const $ = (id) => document.getElementById(id);
const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch {} },
};

// ---------- terminal ----------
const term = new Terminal({ fontSize: 13, cursorBlink: true, convertEol: true, theme: { background: '#111418' } });
const fit = new FitAddon.FitAddon();
term.loadAddon(fit);
term.open($('terminal'));
new ResizeObserver(() => fit.fit()).observe($('terminal'));
term.writeln('A saída do programa aparece aqui.');

let worker = null, running = false, waiting = false, sab = null, ctrl = null, data = null;
let line = '';
const queue = [];
const enc = new TextEncoder();

function deliver() {
  if (!waiting || !queue.length || !worker) return;
  const bytes = queue.shift().slice(0, data.length);
  data.set(bytes);
  ctrl[1] = bytes.length;
  waiting = false;
  Atomics.store(ctrl, 0, 1);
  Atomics.notify(ctrl, 0);
}
term.onData((d) => {
  if (!running) return;
  for (const ch of d) {
    if (ch === '\r') { term.write('\r\n'); queue.push(enc.encode(line + '\n')); line = ''; deliver(); }
    else if (ch === '\x7f') { if (line) { line = [...line].slice(0, -1).join(''); term.write('\b \b'); } }
    else if (ch === '\x04') { if (!line) { queue.push(new Uint8Array(0)); deliver(); } }
    else if (ch >= ' ') { line += ch; term.write(ch); }
  }
});

// ---------- editor ----------
let editor, lang = store.get('lang');
if (!LANGS[lang]) lang = 'c';
for (const [k, v] of Object.entries(LANGS)) $('lang').add(new Option(v.name, k));
$('lang').value = lang;

function setStatus(t) { $('status').textContent = t || ''; }
function setRunning(v) { running = v; $('run').disabled = v; $('stop').disabled = !v; $('lang').disabled = v; }

function showDiag(items, raw) {
  const box = $('errors');
  box.replaceChildren();
  const h = document.createElement('h2');
  h.textContent = 'Relatório de erros';
  box.append(h);
  if (!items.length && !raw) {
    const p = document.createElement('div'); p.className = 'muted'; p.textContent = 'Nenhum erro.'; box.append(p);
  }
  for (const it of items) {
    const b = document.createElement('button');
    b.className = 'item';
    const kind = it.severity === 'warning' ? 'aviso' : 'erro';
    b.innerHTML = `<span class="${it.severity === 'warning' ? 'warn' : 'err'}"></span> <span class="muted"></span> <span></span>`;
    b.children[0].textContent = kind;
    b.children[1].textContent = `linha ${it.line}`;
    b.children[2].textContent = it.message;
    b.onclick = () => { editor.revealLineInCenter(it.line); editor.setPosition({ lineNumber: it.line, column: it.col || 1 }); editor.focus(); };
    box.append(b);
  }
  if (raw) {
    const d = document.createElement('details');
    d.open = !items.length;
    d.innerHTML = '<summary class="muted">Mensagem completa</summary><pre></pre>';
    d.querySelector('pre').textContent = raw;
    box.append(d);
  }
  setBadge(items.length || (raw ? 1 : 0));
  monaco.editor.setModelMarkers(editor.getModel(), 'run', items.map((it) => ({
    startLineNumber: it.line, startColumn: it.col || 1, endLineNumber: it.line,
    endColumn: editor.getModel().getLineMaxColumn(Math.min(it.line, editor.getModel().getLineCount())),
    message: it.message,
    severity: it.severity === 'warning' ? monaco.MarkerSeverity.Warning : monaco.MarkerSeverity.Error,
  })));
}
function resetDiag() {
  $('errors').innerHTML = '<h2>Relatório de erros</h2><div class="muted">Execute o código para ver os erros.</div>';
  setBadge(0);
  if (editor) monaco.editor.setModelMarkers(editor.getModel(), 'run', []);
}

function run() {
  if (running || !editor) return;
  resetDiag(); showTab('term');
  term.reset(); line = ''; queue.length = 0; waiting = false;
  sab = new SharedArrayBuffer(8 + 65536);
  ctrl = new Int32Array(sab, 0, 2); data = new Uint8Array(sab, 8);
  worker = new Worker(LANGS[lang].worker);
  const mine = worker;
  setRunning(true);
  let diagShown = false;
  const end = (text) => { if (worker !== mine) return; mine.terminate(); worker = null; setRunning(false); setStatus(text); if (!diagShown) showDiag([], ''); };
  mine.onmessage = ({ data: m }) => {
    if (worker !== mine) return;
    if (m.type === 'out') term.write(m.data);
    else if (m.type === 'need-input') { waiting = true; deliver(); }
    else if (m.type === 'status') setStatus(m.text);
    else if (m.type === 'diag') { diagShown = true; showDiag(m.items, m.raw); }
    else if (m.type === 'exit') {
      if (m.failed) term.writeln('\x1b[31m[não foi possível executar: veja os erros]\x1b[0m');
      else term.writeln(`\r\n\x1b[90m[fim: código ${m.code}]\x1b[0m`);
      if (m.failed) showTab('err');
      end(m.failed ? 'Erro' : 'Finalizado');
    } else if (m.type === 'fatal') { term.writeln(`\x1b[31m${m.message}\x1b[0m`); end('Falha'); }
  };
  mine.onerror = (e) => { term.writeln(`\x1b[31mErro interno: ${e.message}\x1b[0m`); end('Falha'); };
  mine.postMessage({ code: editor.getValue(), sab });
  term.focus();
}
function stop() {
  if (!running || !worker) return;
  worker.terminate(); worker = null; waiting = false;
  term.writeln('\r\n\x1b[90m[interrompido]\x1b[0m');
  setRunning(false); setStatus('Interrompido');
}


// ---------- painel inferior ----------
let panelH = Number(store.get('panelH')) || 260, collapsed = store.get('collapsed') === '1';
function applyPanel() {
  const max = Math.max(120, innerHeight - 200);
  panelH = Math.min(Math.max(panelH, 120), max);
  $('panel').classList.toggle('collapsed', collapsed);
  $('panel').style.height = collapsed ? '34px' : panelH + 'px';
  $('toggle').textContent = collapsed ? '▴' : '▾';
  setTimeout(() => fit.fit(), 30);
}
function showTab(name) {
  $('tab-term').classList.toggle('on', name === 'term');
  $('tab-err').classList.toggle('on', name === 'err');
  $('terminal').classList.toggle('hide', name !== 'term');
  $('errors').classList.toggle('hide', name !== 'err');
  if (collapsed) { collapsed = false; store.set('collapsed', '0'); applyPanel(); }
  setTimeout(() => fit.fit(), 30);
}
function setBadge(n) { $('badge').textContent = n; $('badge').classList.toggle('hide', !n); }
$('tab-term').onclick = () => showTab('term');
$('tab-err').onclick = () => showTab('err');
$('toggle').onclick = () => { collapsed = !collapsed; store.set('collapsed', collapsed ? '1' : '0'); applyPanel(); };
$('handle').addEventListener('pointerdown', (e) => {
  e.preventDefault();
  const h = $('handle'); h.setPointerCapture(e.pointerId); h.classList.add('drag');
  if (collapsed) { collapsed = false; panelH = 34; }
  const startY = e.clientY, startH = collapsed ? 34 : $('panel').offsetHeight;
  const move = (ev) => { panelH = startH + (startY - ev.clientY); applyPanel(); };
  const up = () => { h.classList.remove('drag'); h.removeEventListener('pointermove', move); h.removeEventListener('pointerup', up); store.set('panelH', String(panelH)); store.set('collapsed', '0'); };
  h.addEventListener('pointermove', move); h.addEventListener('pointerup', up);
});
addEventListener('resize', applyPanel);
applyPanel();

// ---------- arquivo: novo, abrir, salvar ----------
const EXT = { c: 'c', py: 'py', js: 'js' };
function fileName() { return 'codigo.' + EXT[lang]; }
async function saveFile() {
  const text = editor.getValue();
  if (window.showSaveFilePicker) {
    try {
      const handle = await showSaveFilePicker({
        suggestedName: fileName(),
        types: [{ description: 'Código', accept: { 'text/plain': ['.' + EXT[lang], '.txt'] } }],
      });
      const w = await handle.createWritable(); await w.write(text); await w.close();
      return setStatus('Salvo: ' + handle.name);
    } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  a.download = fileName(); a.click(); URL.revokeObjectURL(a.href);
  setStatus('Salvo: ' + fileName());
}
function switchLang(k) {
  lang = k; $('lang').value = k; store.set('lang', k);
  monaco.editor.setModelLanguage(editor.getModel(), LANGS[k].monaco);
}
$('save').onclick = saveFile;
$('new').onclick = () => {
  if (running) return;
  if (!confirm('Começar um arquivo novo? O código atual será substituído.')) return;
  editor.setValue(LANGS[lang].sample); resetDiag(); setStatus('');
};
$('open').onclick = () => { if (!running) $('file').click(); };
$('file').onchange = async () => {
  const f = $('file').files[0]; $('file').value = '';
  if (!f) return;
  const ext = (f.name.split('.').pop() || '').toLowerCase();
  const k = Object.keys(EXT).find((x) => EXT[x] === ext);
  const text = await f.text();
  if (k) { store.set('code-' + lang, editor.getValue()); switchLang(k); }
  editor.setValue(text); resetDiag(); setStatus('Aberto: ' + f.name);
};
addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); saveFile(); } });

$('run').onclick = run;
$('stop').onclick = stop;
$('lang').onchange = () => {
  store.set('code-' + lang, editor.getValue());
  switchLang($('lang').value);
  editor.setValue(store.get('code-' + lang) ?? LANGS[lang].sample);
  resetDiag(); setStatus('');
};

if (!self.crossOriginIsolated) {
  $('run').disabled = true;
  setStatus('Servidor sem os cabeçalhos COOP/COEP: a execução está desativada.');
}

require.config({ paths: { vs: location.origin + '/vendor/monaco/vs' } });
require(['vs/editor/editor.main'], () => {
  editor = monaco.editor.create($('editor'), {
    value: store.get('code-' + lang) ?? LANGS[lang].sample,
    language: LANGS[lang].monaco, theme: 'vs-dark', automaticLayout: true, fontSize: 14, minimap: { enabled: false },
  });
  window.editor = editor; window.term = term;
  let t;
  editor.onDidChangeModelContent(() => { clearTimeout(t); t = setTimeout(() => store.set('code-' + lang, editor.getValue()), 300); });
  editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, run);
  editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, saveFile);
  resetDiag();
  if (self.crossOriginIsolated) $('run').disabled = false;
});
$('run').disabled = true; $('stop').disabled = true;
