/* Pluto · graba el video. Abre video/index.html?grabar=1 en Chrome sin ventana, pide cada cuadro por su instante
   (por eso sale idéntico cada vez) y lo une con la narración. Necesita Chrome y ffmpeg.
   Uso: node video/grabar.js [cuadros por segundo, 20 por omisión] */
const { spawn } = require('child_process'), fs = require('fs'), path = require('path'), os = require('os');
const AQUI = __dirname, FPS = +process.argv[2] || 20, PUERTO = 9391;
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const DUR = JSON.parse(fs.readFileSync(path.join(AQUI, 'datos.js'), 'utf8').replace(/^[^=]*=\s*/, '').replace(/;\s*$/, '')).dur;
(async () => {
  const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'pluto-video-'));
  const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PUERTO}`, `--user-data-dir=${perfil}`, '--no-first-run', '--hide-scrollbars', '--window-size=1280,720', 'about:blank'], { stdio: 'ignore' });
  let pag; for (let i = 0; i < 80 && !pag; i++) { await new Promise((r) => setTimeout(r, 250)); try { pag = (await (await fetch(`http://127.0.0.1:${PUERTO}/json`)).json()).find((x) => x.type === 'page'); } catch { /* aún arrancando */ } }
  const ws = new WebSocket(pag.webSocketDebuggerUrl); await new Promise((r) => { ws.onopen = r; });
  let n = 0; const espera = {}; ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && espera[d.id]) { espera[d.id](d.result || d.error); delete espera[d.id]; } };
  const cdp = (method, params = {}) => new Promise((r) => { espera[++n] = r; ws.send(JSON.stringify({ id: n, method, params })); });
  await cdp('Page.enable'); await cdp('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await cdp('Page.navigate', { url: 'file://' + path.join(AQUI, 'index.html') + '?grabar=1' }); await new Promise((r) => setTimeout(r, 1500));
  await cdp('Runtime.evaluate', { expression: 'document.fonts.ready', awaitPromise: true });
  const salida = process.env.SALIDA || path.join(AQUI, 'pluto.mp4'), total = Math.ceil(Math.min(DUR, +process.env.HASTA || DUR) * FPS); // HASTA y SALIDA: para ensayar un trozo
  const ff = spawn('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-i', path.join(AQUI, 'narracion.m4a'),
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '23', '-tune', 'animation', '-pix_fmt', 'yuv420p', '-r', String(FPS), '-c:a', 'aac', '-b:a', '96k', '-ar', '44100', '-movflags', '+faststart', '-shortest', salida], { stdio: ['pipe', 'inherit', 'inherit'] });
  const fin = new Promise((r) => ff.on('close', r));
  for (let i = 0; i < total; i++) {
    await cdp('Runtime.evaluate', { expression: `PLUTO_VIDEO_IR(${(i / FPS).toFixed(4)})` });
    const s = await cdp('Page.captureScreenshot', { format: 'jpeg', quality: 93 });
    if (!ff.stdin.write(Buffer.from(s.data, 'base64'))) await new Promise((r) => ff.stdin.once('drain', r));
    if (i % (FPS * 30) === 0) console.log(`${Math.round(100 * i / total)} %`);
  }
  ff.stdin.end(); const cod = await fin; ws.close(); const ido = new Promise((r) => chrome.on('exit', r)); chrome.kill(); await ido;
  try { fs.rmSync(perfil, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* el perfil temporal se queda: no afecta al video */ }
  if (cod) throw Error('ffmpeg terminó con error ' + cod);
  console.log(`${salida}: ${(fs.statSync(salida).size / 1e6).toFixed(1)} MB, ${total} cuadros a ${FPS} por segundo`);
  process.exit(0);
})();
