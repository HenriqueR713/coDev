// Copia as bibliotecas de node_modules para public/vendor (ja vem pronto no projeto).
import { cpSync, mkdirSync, rmSync } from 'node:fs';
const to = 'public/vendor';
rmSync(`${to}/monaco`, { recursive: true, force: true });
rmSync(`${to}/pyodide`, { recursive: true, force: true });
rmSync(`${to}/xterm`, { recursive: true, force: true });
mkdirSync(`${to}/xterm`, { recursive: true });
cpSync('node_modules/monaco-editor/min/vs', `${to}/monaco/vs`, { recursive: true });
cpSync('node_modules/@xterm/xterm/lib/xterm.js', `${to}/xterm/xterm.js`);
cpSync('node_modules/@xterm/xterm/css/xterm.css', `${to}/xterm/xterm.css`);
cpSync('node_modules/@xterm/addon-fit/lib/addon-fit.js', `${to}/xterm/addon-fit.js`);
mkdirSync(`${to}/pyodide`, { recursive: true });
for (const f of ['pyodide.js', 'pyodide.asm.js', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json'])
  cpSync(`node_modules/pyodide/${f}`, `${to}/pyodide/${f}`);
console.log('ok');
