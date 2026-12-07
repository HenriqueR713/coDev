importScripts('/vendor/pyodide/pyodide.js', '/workers/common.js');
const say = (text) => postMessage({ type: 'status', text });
const dec = new TextDecoder();

onmessage = async ({ data: { code, sab } }) => {
  initStdin(sab);
  try {
    say('Carregando Python…');
    const py = await loadPyodide({ indexURL: '/vendor/pyodide/' });
    let buf = [];
    const flush = () => { if (buf.length) { postMessage({ type: 'out', data: new Uint8Array(buf) }); buf = []; } };
    beforeInput = flush;
    const sink = { raw: (b) => { buf.push(b & 255); if (b === 10 || buf.length > 4096) flush(); } };
    py.setStdout(sink);
    py.setStderr(sink);
    py.setStdin({ stdin: () => { const b = readBytes(65536); return b.length ? dec.decode(b).replace(/\r?\n$/, '') : null; } });

    say('Executando…');
    try {
      py.runPython(code);
      flush();
      postMessage({ type: 'exit', code: 0 });
    } catch (e) {
      flush();
      const tb = String(e.message || e);
      if (/(^|\n)SystemExit/.test(tb)) return postMessage({ type: 'exit', code: 0 });
      const lines = [...tb.matchAll(/File "<exec>", line (\d+)/g)];
      const last = tb.trim().split('\n').pop();
      const items = lines.length ? [{ line: +lines[lines.length - 1][1], severity: 'error', message: last }] : [];
      postMessage({ type: 'diag', items, raw: tb.trim() });
      postMessage({ type: 'exit', code: 1, failed: true });
    }
  } catch (e) {
    postMessage({ type: 'fatal', message: String(e && e.message || e) });
  }
};
