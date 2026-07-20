const { app, BrowserWindow, ipcMain, shell, Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { spawn } = require('child_process');
const crypto = require('crypto');

// --- Cross-platform ffmpeg path (mac/win/linux) ---
// bin/ is kept OUTSIDE the asar (asarUnpack) so the native binary can be executed.
const ffName = process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg';
const baseDir = __dirname.replace('app.asar', 'app.asar.unpacked');
const FFMPEG = path.join(baseDir, 'bin', ffName);

let authed = false;
let VALID_KEYS = new Set();
try { VALID_KEYS = new Set(require('./valid-keys.js').map(k => String(k).toUpperCase())); } catch(_) {}
function licFile(){ return path.join(app.getPath('userData'), 'license.json'); }
function readLic(){ try { return JSON.parse(fs.readFileSync(licFile(), 'utf8')); } catch(_) { return null; } }
function normKey(s){ const c = String(s||'').toUpperCase().replace(/[^A-Z0-9]/g,''); return c.length === 12 ? c.replace(/(.{4})(.{4})(.{4})/, '$1-$2-$3') : c; }
function machineGuid(){
  try {
    const { execSync } = require('child_process');
    if(process.platform === 'darwin'){
      const out = execSync('ioreg -rd1 -c IOPlatformExpertDevice', { timeout: 4000 }).toString();
      const m = out.match(/"IOPlatformUUID"\s*=\s*"([\w-]+)"/i);
      return m ? m[1] : '';
    }
    if(process.platform === 'win32'){
      const out = execSync('reg query "HKLM\\SOFTWARE\\Microsoft\\Cryptography" /v MachineGuid', { timeout: 4000, windowsHide: true }).toString();
      const m = out.match(/MachineGuid\s+REG_SZ\s+([\w-]+)/i);
      return m ? m[1] : '';
    }
    // linux fallback: machine-id
    try { return fs.readFileSync('/etc/machine-id','utf8').trim(); } catch(_) { return ''; }
  } catch(_) { return ''; }
}
function getHwid(){ let raw; const mg = machineGuid(); if(mg){ raw = 'MG:' + mg; } else { const parts = []; try { const c = os.cpus(); if(c && c[0]) parts.push(c[0].model); } catch(_){} parts.push(os.arch(), os.platform(), os.hostname()); try { const ni = os.networkInterfaces(); const macs = []; for(const k in ni){ for(const a of ni[k]){ if(a && a.mac && a.mac !== '00:00:00:00:00:00' && !a.internal) macs.push(a.mac); } } macs.sort(); parts.push(macs.join(',')); } catch(_){} raw = 'CMP:' + parts.filter(Boolean).join('|'); } return crypto.createHash('sha256').update(raw).digest('hex').slice(0, 32); }
function isActivated(){ const l = readLic(); return !!(l && l.activated && l.key && VALID_KEYS.has(String(l.key).toUpperCase()) && l.hwid && l.hwid === getHwid()); }

function createWindow(){
  const win = new BrowserWindow({
    width: 1120, height: 780, minWidth: 920, minHeight: 600,
    frame: false,
    backgroundColor: '#0a0e13',
    title: 'Bender Media Studio',
    icon: path.join(__dirname, 'logo.png'),
    autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false }
  });
  win.setMenuBarVisibility(false);
  win.loadFile('index.html');
}

Menu.setApplicationMenu(null);
app.whenReady().then(() => {
  try { authed = isActivated(); } catch(_) {}
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });

function tail(s){ s = String(s || ''); return s.length > 500 ? s.slice(-500) : s; }

function run(args, onProgress){
  return new Promise((resolve) => {
    let p;
    try { p = spawn(FFMPEG, args); }
    catch(e){ return resolve({ code: -1, err: String(e) }); }
    let err = ''; let dur = 0;
    p.stderr.on('data', d => {
      const s = d.toString(); err += s;
      if(!dur){ const m = s.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/); if(m){ dur = (+m[1])*3600 + (+m[2])*60 + parseFloat(m[3]); } }
      const all = s.match(/time=(\d+):(\d+):(\d+(?:\.\d+)?)/g);
      if(all && all.length && dur > 0 && onProgress){ const last = all[all.length-1].match(/time=(\d+):(\d+):(\d+(?:\.\d+)?)/); const cur = (+last[1])*3600 + (+last[2])*60 + parseFloat(last[3]); onProgress(Math.max(0, Math.min(1, cur/dur))); }
    });
    p.on('error', e => resolve({ code: -1, err: String(e) }));
    p.on('close', code => resolve({ code, err }));
  });
}

async function ff(args, onProgress){
  const r = await run(args, onProgress);
  if(r.code !== 0) throw new Error('ffmpeg code ' + r.code + ': ' + tail(r.err));
  return r;
}

async function processJob(job, onProgress){
  const input = job.input;
  const dir = path.dirname(input);
  const ext = (path.extname(input) || '.mp4');
  const base = path.basename(input, path.extname(input)) || 'file';
  const o = job.options || {};
  if(job.tool === 'gif'){
    const pal = path.join(os.tmpdir(), 'bender_pal_' + Date.now() + '.png');
    await ff(['-y','-i',input,'-vf','fps=' + o.fps + ',scale=-1:-1:flags=lanczos,palettegen', pal]);
    const out = path.join(dir, base + '_' + o.res + 'p.gif');
    const pu = o.dither ? 'paletteuse=dither=bayer:bayer_scale=5' : 'paletteuse';
    await ff(['-y','-i',input,'-i',pal,'-filter_complex','fps=' + o.fps + ',scale=-1:' + o.res + ':flags=lanczos[x];[x][1:v]' + pu, out], onProgress);
    try { fs.unlinkSync(pal); } catch(e) {}
    return [out];
  }
  if(job.tool === 'cut'){
    const outDir = path.join(dir, base + '_cut');
    fs.mkdirSync(outDir, { recursive: true });
    const pat = path.join(outDir, base + '_%03d' + ext);
    await run(['-y','-i',input,'-map','0:v?','-map','0:a?','-c','copy','-segment_time',String(o.sec),'-f','segment','-reset_timestamps','1',pat], onProgress);
    let outs = fs.readdirSync(outDir).filter(f => f.toLowerCase().endsWith(ext.toLowerCase())).map(f => path.join(outDir, f));
    if(!outs.length){
      await ff(['-y','-i',input,'-map','0:v?','-map','0:a?','-c:v','libx264','-c:a','aac','-segment_time',String(o.sec),'-f','segment','-reset_timestamps','1',pat], onProgress);
      outs = fs.readdirSync(outDir).filter(f => f.toLowerCase().endsWith(ext.toLowerCase())).map(f => path.join(outDir, f));
    }
    outs.sort();
    return outs;
  }
  if(job.tool === 'mvid'){
    const out = path.join(dir, base + '_mirrored' + ext);
    await ff(['-y','-i',input,'-vf',o.dir,'-c:a','copy',out], onProgress);
    return [out];
  }
  if(job.tool === 'mphoto'){
    const out = path.join(dir, base + '_flipped' + ext);
    const a = ['-y','-i',input,'-vf',o.dir];
    if(o.meta) a.push('-map_metadata','-1');
    a.push(out);
    await ff(a, onProgress);
    return [out];
  }
  if(job.tool === 'mp4'){
    const out = path.join(dir, base + '_mp4.mp4');
    const a = ['-y','-i',input,'-c:v','libx264','-preset',o.preset,'-tune','fastdecode'];
    if(o.crf) a.push('-crf', String(o.crf));
    a.push('-c:a','aac',out);
    await ff(a, onProgress);
    return [out];
  }
  throw new Error('unknown tool');
}

ipcMain.handle('process', async (e, job) => {
  if(!authed) return { ok: false, error: 'Заблокировано: введите лицензионный ключ' };
  try { const outputs = await processJob(job, v => e.sender.send('progress', { id: job.id, value: v })); return { ok: true, outputs }; }
  catch(err){ return { ok: false, error: String(err && err.message || err) }; }
});
ipcMain.handle('open-folder', (e, p) => { try { shell.showItemInFolder(p); return true; } catch(_) { return false; } });
ipcMain.handle('open-file', (e, p) => shell.openPath(p));
ipcMain.handle('ffmpeg-exists', () => { try { return fs.existsSync(FFMPEG); } catch(_) { return false; } });
ipcMain.handle('license-status', () => { try { authed = isActivated(); } catch(_) {} return { activated: authed }; });
ipcMain.handle('license-activate', (e, key) => { const k = normKey(key); if(!VALID_KEYS.has(k)) return { ok: false, error: 'Неверный ключ' }; try { fs.writeFileSync(licFile(), JSON.stringify({ key: k, hwid: getHwid(), activated: true, date: new Date().toISOString() })); authed = true; return { ok: true }; } catch(err){ return { ok: false, error: String(err) }; } });
ipcMain.on('win-min', (e) => { const w = BrowserWindow.fromWebContents(e.sender); if(w) w.minimize(); });
ipcMain.on('win-max', (e) => { const w = BrowserWindow.fromWebContents(e.sender); if(w){ w.isMaximized() ? w.unmaximize() : w.maximize(); } });
ipcMain.on('win-close', (e) => { const w = BrowserWindow.fromWebContents(e.sender); if(w) w.close(); });
