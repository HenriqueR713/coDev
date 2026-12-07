importScripts('/vendor/c/shared.js', '/workers/common.js');
const base = '/vendor/c/';
const say = (text) => postMessage({ type: 'status', text });

onmessage = async ({ data: { code, sab } }) => {
  initStdin(sab);
  let phase = 'compile', log = '';
  try {
    say('Carregando compilador de C…');
    const fetchBuf = async (n) => (await fetch(base + n)).arrayBuffer();
    const api = new API({
      readBuffer: fetchBuf,
      compileStreaming: async (n) => WebAssembly.compile(await fetchBuf(n)),
      hostWrite: (s) => {
        if (phase === 'compile') log += s;
        else if (!s.startsWith('\x1b[91mError: process exited')) postMessage({ type: 'out', data: toBytes(s) });
      },
    });
    api.hostLog = () => {};
    api.hostLogAsync = (m, p) => p;
    await api.ready;
    api.memfs.stdinReader = readBytes;

    say('Compilando…');
    // stdout sem buffer, para o texto antes do scanf aparecer; "#line 1" mantem a numeracao das linhas.
    const prefix = '#include <stdio.h>\n__attribute__((constructor)) static void _io_(void){setvbuf(stdout,0,_IONBF,0);}\n#line 1\n';
    let ok = true;
    try {
      await api.compile({ input: 'main.c', contents: new TextEncoder().encode(prefix + code).buffer, obj: 'main.o', lang: 'c' });
      await api.link('main.o', 'main.wasm');
    } catch (e) { ok = false; }

    const text = stripAnsi(log).replace(/^Error: process exited.*$/m, '').trim();
    const items = [];
    for (const m of text.matchAll(/^main\.c:(\d+):(\d+): (fatal error|error|warning): (.*)$/gm))
      items.push({ line: +m[1], col: +m[2], severity: m[3] === 'warning' ? 'warning' : 'error', message: m[4] });
    postMessage({ type: 'diag', items, raw: text });
    if (!ok) return postMessage({ type: 'exit', code: null, failed: true });

    phase = 'run';
    say('Executando…');
    const mod = await WebAssembly.compile(api.memfs.getFileContents('main.wasm'));
    try {
      await api.run(mod, 'main.wasm');
      postMessage({ type: 'exit', code: 0 });
    } catch (e) {
      if (e && e.code !== undefined) postMessage({ type: 'exit', code: e.code });
      else postMessage({ type: 'fatal', message: String(e && e.message || e) });
    }
  } catch (e) {
    postMessage({ type: 'fatal', message: String(e && e.message || e) });
  }
};
