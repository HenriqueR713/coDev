// Entrada de teclado bloqueante: o programa espera aqui ate a pessoa digitar uma linha.
let ctrl = null, dataBuf = null, pending = new Uint8Array(0);
let beforeInput = () => {};
function initStdin(sab) { ctrl = new Int32Array(sab, 0, 2); dataBuf = new Uint8Array(sab, 8); }
function readBytes(max) {
  if (pending.length === 0) {
    beforeInput();
    postMessage({ type: 'need-input' });
    Atomics.wait(ctrl, 0, 0);
    const len = ctrl[1];
    pending = dataBuf.slice(0, len);
    Atomics.store(ctrl, 0, 0);
    if (len === 0) return pending; // fim da entrada (Ctrl+D)
  }
  const out = pending.slice(0, max);
  pending = pending.slice(max);
  return out;
}
const toBytes = (s) => { const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i) & 255; return u; };
const stripAnsi = (s) => s.replace(/\x1b\[[0-9;]*m/g, '');
