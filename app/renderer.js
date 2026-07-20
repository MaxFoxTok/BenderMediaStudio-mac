const TOOLS = [
  { id:'gif',    icon:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M7 5v14M17 5v14M3 9.5h4M3 14.5h4M17 9.5h4M17 14.5h4"/></svg>', name:'Видео → GIF',        sub:'Качественный GIF',          tag:'GIF',    accept:'video/*' },
  { id:'cut',    icon:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.12 15.88M14.47 14.48 20 20M8.12 8.12 12 12"/></svg>', name:'Нарезать видео',     sub:'На отрезки по N сек',      tag:'CUT',    accept:'video/*' },
  { id:'mvid',   icon:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18" stroke-dasharray="3 3"/><path d="M3 7v10l5-5z"/><path d="M21 7v10l-5-5z"/></svg>', name:'Отзеркалить видео', sub:'Горизонт/вертикаль',    tag:'MIRROR', accept:'video/*' },
  { id:'mphoto', icon:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2.5"/><circle cx="8.5" cy="8.5" r="1.6"/><path d="m21 15-5-5L5 21"/></svg>', name:'Отзеркалить фото',  sub:'JPG/PNG + чистка EXIF',     tag:'MIRROR', accept:'image/*' },
  { id:'mp4',    icon:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="6" width="13" height="12" rx="2.5"/><path d="m15.5 9.5 6-3.5v12l-6-3.5z"/></svg>', name:'Любое видео → MP4',  sub:'Перекодировать в H.264', tag:'MP4',    accept:'video/*' }
];
const S = { tool:'gif', gif:{ res:480, fps:24, dither:true }, cut:{ sec:5, mode:'preset' }, mvid:{ dir:'hflip' }, mphoto:{ dir:'hflip', meta:true }, mp4:{ preset:'faster', crf:'' } };
let files = []; let uid = 0; let running = false;
const $ = s => document.querySelector(s);
const navEl=$('#nav'), optsEl=$('#opts'), qEl=$('#queue'), hT=$('#hT'), hD=$('#hD'), hTag=$('#hTag');
const edot=$('#edot'), efoot=$('#efoot'), dz=$('#dz'), picker=$('#picker'), runBtn=$('#run');
function esc(s){ return String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }
function fmtSize(n){ if(n>1048576) return (n/1048576).toFixed(1)+' МБ'; if(n>1024) return (n/1024).toFixed(0)+' КБ'; return (n||0)+' Б'; }
function setEngine(kind, txt){ edot.className = 'edot ' + (kind||''); efoot.textContent = txt; }

navEl.innerHTML = TOOLS.map(t => '<button class="navi" data-id="'+t.id+'"><span class="ni">'+t.icon+'</span><span class="nt"><b>'+esc(t.name)+'</b><i>'+esc(t.sub)+'</i></span></button>').join('');
navEl.querySelectorAll('.navi').forEach(b => b.onclick = () => { S.tool = b.dataset.id; render(); });

function optRow(label, html){ return '<div class="orow"><label>'+esc(label)+'</label><div class="octl">'+html+'</div></div>'; }
function segBtns(name, cur, list){ return '<div class="seg">'+list.map(o => '<button class="sg'+(String(o.v)===String(cur)?' on':'')+'" data-set="'+name+'" data-v="'+o.v+'">'+esc(o.l)+'</button>').join('')+'</div>'; }

function render(){
  navEl.querySelectorAll('.navi').forEach(b => b.classList.toggle('on', b.dataset.id===S.tool));
  const t = TOOLS.find(x => x.id===S.tool);
  hT.textContent = t.name; hD.textContent = t.sub; hTag.textContent = t.tag;
  picker.setAttribute('accept', t.accept);
  let h = '';
  if(S.tool==='gif'){
    h += optRow('Высота (по ширине авто)', segBtns('gif.res', S.gif.res, [{v:480,l:'480p'},{v:720,l:'720p'},{v:1080,l:'1080p'}]));
    h += optRow('Кадры/сек', segBtns('gif.fps', S.gif.fps, [{v:12,l:'12'},{v:18,l:'18'},{v:24,l:'24'},{v:30,l:'30'}]));
    h += optRow('Сглаживание (dither)', '<button class="chk'+(S.gif.dither?' on':'')+'" data-toggle="gif.dither"><span class="box">'+(S.gif.dither?'✓':'')+'</span> '+(S.gif.dither?'Вкл':'Выкл')+'</button>');
  } else if(S.tool==='cut'){
    let cutCtl = segBtns('cut.mode', S.cut.mode, [{v:'preset',l:'Пресеты'},{v:'custom',l:'Своё'}]);
    if(S.cut.mode==='custom'){
      cutCtl += '<span class="numwrap"><input class="num mini" type="number" min="1" max="3600" step="1" data-num="cut.sec" value="'+esc(String(S.cut.sec))+'"><span class="nsuf">сек</span></span>';
    } else {
      cutCtl += segBtns('cut.sec', S.cut.sec, [{v:3,l:'3'},{v:5,l:'5'},{v:7,l:'7'},{v:10,l:'10'},{v:15,l:'15'}]);
    }
    h += optRow('Длина отрезка (сек)', cutCtl);
  } else if(S.tool==='mvid'){
    h += optRow('Направление', segBtns('mvid.dir', S.mvid.dir, [{v:'hflip',l:'↔ Горизонт'},{v:'vflip',l:'↕ Вертикаль'}]));
  } else if(S.tool==='mphoto'){
    h += optRow('Направление', segBtns('mphoto.dir', S.mphoto.dir, [{v:'hflip',l:'↔ Горизонт'},{v:'vflip',l:'↕ Вертикаль'}]));
    h += optRow('Удалить EXIF', '<button class="chk'+(S.mphoto.meta?' on':'')+'" data-toggle="mphoto.meta"><span class="box">'+(S.mphoto.meta?'✓':'')+'</span> '+(S.mphoto.meta?'Да':'Нет')+'</button>');
  } else if(S.tool==='mp4'){
    h += optRow('Пресет (скорость/размер)', segBtns('mp4.preset', S.mp4.preset, [{v:'veryfast',l:'Быстро'},{v:'faster',l:'Средне'},{v:'medium',l:'Качество'}]));
    h += optRow('CRF (пусто → авто, 18-28)', '<input class="num" type="number" min="0" max="51" placeholder="авто" data-num="mp4.crf" value="'+(S.mp4.crf||'')+'">');
  }
  optsEl.innerHTML = h;
}

optsEl.addEventListener('click', e => {
  const sg = e.target.closest('[data-set]');
  if(sg){ const [g,k]=sg.dataset.set.split('.'); let v=sg.dataset.v; if(!isNaN(v)&&v!=='')v=Number(v); S[g][k]=v; render(); return; }
  const tg = e.target.closest('[data-toggle]');
  if(tg){ const [g,k]=tg.dataset.toggle.split('.'); S[g][k]=!S[g][k]; render(); return; }
});
optsEl.addEventListener('input', e => {
  const n = e.target.closest('[data-num]');
  if(n){ const [g,k]=n.dataset.num.split('.'); S[g][k]=n.value; }
});

function optsForTool(){
  if(S.tool==='gif') return { res:S.gif.res, fps:S.gif.fps, dither:S.gif.dither };
  if(S.tool==='cut'){ const n = Number(S.cut.sec); return { sec: (n>0 ? n : 5) }; }
  if(S.tool==='mvid') return { dir:S.mvid.dir };
  if(S.tool==='mphoto') return { dir:S.mphoto.dir, meta:S.mphoto.meta };
  if(S.tool==='mp4') return { preset:S.mp4.preset, crf:S.mp4.crf };
  return {};
}

function filePath(f){ if(f && f.path) return f.path; try{ if(window.api && window.api.pathForFile) return window.api.pathForFile(f); }catch(e){} return ''; }
function addFiles(list){ for(const f of list){ const p = filePath(f); if(!p) continue; files.push({ id:++uid, path:p, name:f.name||p.split(/[\\/]/).pop(), size:f.size||0, status:'queued', progress:0, outputs:[], error:null }); } renderQueue(); }
function removeItem(id){ files = files.filter(x => x.id!==id); renderQueue(); }
function statusIcon(it){ if(it.status==='done') return '✓'; if(it.status==='error') return '⚠'; if(it.status==='processing') return '⏳'; return '📄'; }

function renderQueue(){
  if(!files.length){ qEl.innerHTML = '<div class="empty">Очередь пуста. Перетащи файлы сюда.</div>'; runBtn.disabled = true; return; }
  runBtn.disabled = running;
  qEl.innerHTML = files.map(it => {
    let outs = '';
    if(it.outputs && it.outputs.length){
      const lst = it.outputs.slice(0,6).map(p => '<button class="dlchip" data-openf="'+esc(p)+'">▶ '+esc(p.split(/[\\/]/).pop())+'</button>').join('');
      const more = it.outputs.length>6 ? '<span class="qmeta">+'+(it.outputs.length-6)+'</span>' : '';
      outs = '<div class="qouts">'+lst+more+'<button class="dlchip ghost" data-folder="'+esc(it.outputs[0])+'">📂 Папка</button></div>';
    }
    const err = it.error ? '<div class="qerr">'+esc(it.error)+'</div>' : '';
    const meta = it.status==='done' ? ' · готово ('+it.outputs.length+')' : (it.status==='processing' ? ' · '+Math.round((it.progress||0)*100)+'%' : '');
    const bar = it.status==='processing' ? '<div class="qbar"><i style="width:'+Math.round((it.progress||0)*100)+'%"></i></div>' : '';
    return '<div class="qitem '+it.status+'"><div class="qico">'+statusIcon(it)+'</div><div class="qbody"><div class="qname">'+esc(it.name)+'</div><div class="qmeta">'+fmtSize(it.size)+meta+'</div>'+bar+outs+err+'</div><button class="qdel" data-del="'+it.id+'">×</button></div>';
  }).join('');
  qEl.querySelectorAll('[data-del]').forEach(b => b.onclick = () => removeItem(Number(b.dataset.del)));
  qEl.querySelectorAll('[data-openf]').forEach(b => b.onclick = () => window.api.openFile(b.dataset.openf));
  qEl.querySelectorAll('[data-folder]').forEach(b => b.onclick = () => window.api.openFolder(b.dataset.folder));
}

window.api.onProgress(d => { const it = files.find(x => x.id===d.id); if(it && it.status==='processing'){ it.progress = d.value; renderQueue(); } });

async function processItem(it){
  it.status = 'processing'; it.progress = 0; it.error = null; it.outputs = []; renderQueue();
  const res = await window.api.process({ id:it.id, tool:S.tool, input:it.path, options:optsForTool() });
  if(res && res.ok){ it.outputs = res.outputs || []; it.status = 'done'; }
  else { it.status = 'error'; it.error = (res && res.error) || 'Ошибка'; }
  it.progress = 1; renderQueue();
}
async function runAll(){
  if(running) return;
  const todo = files.filter(x => x.status!=='done');
  if(!todo.length) return;
  running = true; runBtn.textContent = '⏳ Обработка…'; renderQueue();
  for(const it of todo){ if(!files.includes(it)) continue; await processItem(it); }
  running = false; runBtn.textContent = '▶ Обработать всё'; renderQueue();
}

dz.onclick = () => picker.click();
picker.onchange = () => { if(picker.files && picker.files.length) addFiles(picker.files); picker.value=''; };
['dragenter','dragover'].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.add('over'); }));
['dragleave','drop'].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.remove('over'); }));
dz.addEventListener('drop', e => { const dt = e.dataTransfer; if(dt && dt.files && dt.files.length) addFiles(dt.files); });
window.addEventListener('dragover', e => e.preventDefault());
window.addEventListener('drop', e => e.preventDefault());
runBtn.onclick = runAll;
$('#clr').onclick = () => { if(running) return; files = []; renderQueue(); };
const _wmin=document.getElementById('wmin'); if(_wmin) _wmin.onclick=()=>{ if(window.api&&window.api.winMin) window.api.winMin(); };
const _wmax=document.getElementById('wmax'); if(_wmax) _wmax.onclick=()=>{ if(window.api&&window.api.winMax) window.api.winMax(); };
const _wclose=document.getElementById('wclose'); if(_wclose) _wclose.onclick=()=>{ if(window.api&&window.api.winClose) window.api.winClose(); };

(async () => {
  try { const ok = await window.api.ffmpegExists(); if(ok) setEngine('ok', 'ffmpeg готов · нативно'); else setEngine('err', 'ffmpeg.exe не найден в папке bin'); }
  catch(e){ setEngine('err', 'ffmpeg недоступен'); }
})();

render(); renderQueue();

(async () => {
  const lock = document.getElementById('lock');
  if(!lock || !window.api || !window.api.licenseStatus) return;
  const pw = document.getElementById('lockPw'), pw2 = document.getElementById('lockPw2');
  const err = document.getElementById('lockErr'), go = document.getElementById('lockGo');
  const lockT = document.getElementById('lockT'), lockD = document.getElementById('lockD');
  let activated = false;
  try { const st = await window.api.licenseStatus(); activated = !!(st && st.activated); } catch(e){}
  if(activated){ lock.style.display = 'none'; return; }
  lock.style.display = 'flex';
  lockT.textContent = 'Активация';
  lockD.textContent = 'Введите лицензионный ключ. После активации это окно больше не появится.';
  pw2.style.display = 'none';
  pw.type = 'text';
  pw.placeholder = 'XXXX-XXXX-XXXX';
  pw.setAttribute('maxlength', '14');
  pw.style.textTransform = 'uppercase';
  pw.style.textAlign = 'center';
  pw.style.letterSpacing = '2px';
  go.textContent = 'Активировать';
  pw.addEventListener('input', () => {
    const c = pw.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
    const g = c.match(/.{1,4}/g);
    pw.value = g ? g.join('-') : '';
  });
  function unlock(){ lock.style.display = 'none'; }
  async function submit(){
    err.textContent = '';
    const val = pw.value.trim();
    if(!val){ err.textContent = 'Введите ключ'; return; }
    let r; try { r = await window.api.licenseActivate(val); } catch(e){ r = null; }
    if(r && r.ok) unlock();
    else { err.textContent = (r && r.error) || 'Неверный ключ'; pw.focus(); pw.select(); }
  }
  go.onclick = submit;
  pw.addEventListener('keydown', e => { if(e.key === 'Enter') submit(); });
  setTimeout(() => pw.focus(), 60);
})();
