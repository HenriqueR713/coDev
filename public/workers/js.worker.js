importScripts('/workers/common.js');
const dec = new TextDecoder();

onmessage = ({ data: { code, sab } }) => {
  initStdin(sab);
  postMessage({ type: 'status', text: 'Executando…' });
  const out = (s) => postMessage({ type: 'out', data: s });
  const show = (v) => typeof v === 'string' ? v : (() => { try { return typeof v === 'object' && v !== null ? JSON.stringify(v) : String(v); } catch { return String(v); } })();
  const log = (...a) => out(a.map(show).join(' ') + '\n');
  console.log = console.info = console.debug = log;
  console.error = console.warn = log;
  // prompt("texto") e input("texto") leem uma linha digitada no terminal.
  const input = (msg = '') => { if (msg) out(String(msg)); const b = readBytes(65536); return b.length ? dec.decode(b).replace(/\r?\n$/, '') : null; };
  let fn;
  try {
    fn = new Function('prompt', 'input', code);
  } catch (e) {
    postMessage({ type: 'diag', items: [], raw: `${e.name}: ${e.message}` });
    return postMessage({ type: 'exit', code: 1, failed: true });
  }
  try {
    fn(input, input);
    postMessage({ type: 'exit', code: 0 });
  } catch (e) {
    const m = /<anonymous>:(\d+):(\d+)/.exec(String(e && e.stack));
    const items = [{ line: m ? Math.max(1, +m[1] - 2) : 1, col: m ? +m[2] : 1, severity: 'error', message: `${e && e.name}: ${e && e.message}` }];
    if (!m) items.length = 0;
    postMessage({ type: 'diag', items, raw: String(e && e.stack || e) });
    postMessage({ type: 'exit', code: 1, failed: true });
  }
};
