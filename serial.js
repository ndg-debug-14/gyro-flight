// Web Serial reader for the RP2040 controller. Lines look like "P,pitch,roll,yawRate".
export const hasSerial = 'serial' in navigator;

let port = null, writer = null, reader = null, connected = false;

export const isConnected = () => connected;

// Re-open a board this browser was given permission for before (no port picker needed).
export async function autoConnect(onSample, onStatus) {
  if (!hasSerial || connected) return false;
  const ports = await navigator.serial.getPorts();
  if (!ports.length) return false;
  try { await openPort(ports[0], onSample, onStatus); return true; } catch { return false; }
}

export async function connectBoard(onSample, onStatus) {
  if (!hasSerial) throw new Error('Web Serial is not supported. Use Edge or Chrome.');
  if (connected) return;                       // already connected: nothing to do
  const p = await navigator.serial.requestPort();
  await openPort(p, onSample, onStatus);
}

async function openPort(p, onSample, onStatus) {
  try {
    await p.open({ baudRate: 115200 });
  } catch (e) {
    if (p.readable) { /* this page already has it open */ }
    else throw new Error('The board is busy. Close other game tabs and the Arduino IDE, then unplug and replug the board.');
  }
  try { await p.setSignals({ dataTerminalReady: true, requestToSend: true }); } catch { /* not supported */ }
  port = p; connected = true;
  onStatus('connected');

  const dec = new TextDecoderStream();
  port.readable.pipeTo(dec.writable).catch(() => {});
  reader = dec.readable.getReader();
  const enc = new TextEncoderStream();
  enc.readable.pipeTo(port.writable).catch(() => {});
  writer = enc.writable.getWriter();

  let buf = '';
  (async () => {
    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += value;
        let i;
        while ((i = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, i).trim();
          buf = buf.slice(i + 1);
          if (!line.startsWith('P,')) continue;
          const [, a, b, c] = line.split(',');
          const pitch = parseFloat(a), roll = parseFloat(b), yaw = parseFloat(c);
          if (Number.isFinite(pitch) && Number.isFinite(roll) && Number.isFinite(yaw)) onSample({ pitch, roll, yaw });
        }
      }
    } catch { /* port closed or unplugged */ }
    connected = false;
    onStatus('disconnected');
  })();
}

// release the port when the page closes or reloads, so the next page can open it
addEventListener('pagehide', () => { try { reader && reader.cancel(); port && port.close(); } catch { /* ignore */ } });

export function sendToBoard(ch) { if (writer) writer.write(ch); }

// Close and re-open the same port (used when the board stops sending data).
export async function reopen(onSample, onStatus) {
  if (!port) return;
  const p = port;
  try { await reader.cancel(); } catch { /* ignore */ }
  try { writer.releaseLock(); } catch { /* ignore */ }
  await new Promise(r => setTimeout(r, 300));
  try { await p.close(); } catch { /* ignore */ }
  connected = false;
  await new Promise(r => setTimeout(r, 500));
  try { await openPort(p, onSample, onStatus); } catch { onStatus('disconnected'); }
}
