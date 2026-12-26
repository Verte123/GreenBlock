/* Angry Drones: screens, touch controls, drawing, sound and the link between two phones. */
(function () {
'use strict';
const { ROUNDS, PART, DRONE, POWER, SLING, X0, AREA_W, AREA_H, DT, Sim } = AD;
const $ = s => document.querySelector(s), Q = new URLSearchParams(location.search), LOCAL = Q.has('local');
const ROOMS = window.__AD_ROOMS || 'wss://greenblock-rooms.ric-green.workers.dev';
const KEY = 'angrydrones', esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const cv = $('#c'), ctx = cv.getContext('2d'), stage = $('#stage');

let G = null;            // the battle: everything both phones must agree on
let me = 0, solo = false, skill = 1, myName = store.get(KEY + '-name') || '';
let screen = 'title', mode = '';   // mode (in battle): aim, think, fly, watch, hold
let draft = [], drag = null, sel = null, nextId = 1;
let sim = null, play = null, view = new Map(), shots = [], tower = [];
let aim = null, pickD = null, pickP = '', holdT = 0, lastStats = null, cpu = null, tapsDue = [];
let cam = 1, jolt = 0, bits = [], flash = [], clock = 0, bigT = 0;

/* ---------- screen fitting ---------- */
let W = 0, H = 0, S = 1, OX = 0, OY = 0, DPR = 1, artAt = 0;
function resize() {
  W = innerWidth; H = innerHeight; DPR = Math.min(3, devicePixelRatio || 1);
  S = Math.min(W / 844, H / 390); OX = (W - 844 * S) / 2; OY = (H - 390 * S) / 2;
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  stage.style.transform = `translate(${OX}px,${OY}px) scale(${S})`;
  const need = S * DPR; if (W > H && Math.abs(need - artAt) > .25) { artAt = need; ART.load(Math.max(1, need)).catch(() => {}); }
}
addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 250));
const at = e => ({ x: (e.clientX - OX) / S, y: (e.clientY - OY) / S });

/* ---------- sound ---------- */
let ac = null, mute = !!store.get(KEY + '-mute'), hum = null;
function wake() { if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (A) try { ac = new A(); } catch {} } if (ac && ac.state !== 'running') ac.resume().catch(() => {}); }
function tone(f, f2, len, type = 'sine', vol = .2, when = 0) {
  if (!ac || mute) return; const t = ac.currentTime + when, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len);
}
function noise(len, freq, vol) {
  if (!ac || mute) return; const t = ac.currentTime, n = Math.floor(ac.sampleRate * len), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; f.type = 'lowpass'; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(80, t + len); g.gain.value = vol; s.connect(f).connect(g).connect(ac.destination); s.start(t);
}
function buzz(on) {
  if (on && ac && !mute && !hum) { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = 145; g.gain.value = .035; o.connect(g).connect(ac.destination); o.start(); hum = { o, g }; }
  if (!on && hum) { try { hum.o.stop(); } catch {} hum = null; }
}
const SFX = {
  twang() { tone(320, 90, .25, 'triangle', .3); }, hit(s) { noise(.16, 900, Math.min(.6, .15 + s / 50)); }, crack() { noise(.2, 3200, .3); },
  boom(R) { noise(.9, 900, .9); tone(110, 30, .7, 'sine', .5); }, die() { tone(300, 120, .35, 'square', .06); }, tap() { tone(500, 1100, .16, 'sawtooth', .1); },
  put() { tone(210, 140, .08, 'triangle', .2); }, no() { tone(180, 110, .2, 'square', .08); }, win() { [392, 494, 587, 784].forEach((f, i) => tone(f, f, .3, 'triangle', .2, i * .13)); }, turn() { tone(660, 880, .14, 'sine', .14); },
};
document.addEventListener('pointerdown', wake, true); document.addEventListener('touchend', wake, true);

/* ---------- small helpers ---------- */
function show(s) {
  screen = s; document.querySelectorAll('.scr').forEach(e => e.classList.toggle('on', e.id === s));
  $('#bSound').style.display = s === 'title' ? '' : 'none'; $('#bMenu').style.display = ['build', 'battle', 'intro', 'result'].includes(s) ? '' : 'none';
  if (s !== 'battle') buzz(false);
}
function big(t, secs = 1.8) { $('#big').textContent = t; bigT = secs; }
const rand = (...n) => { let h = 2166136261; for (const v of n) { h ^= v; h = Math.imul(h, 16777619); h ^= h >>> 13; } h = Math.imul(h ^ (h >>> 15), 2246822507); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
const shooter = () => (G.first + G.r + G.n) % 2;
const windNow = () => { const w = ROUNDS[G.r].wind; return w ? Math.round((rand(G.seed, G.r, G.n) * 2 - 1) * w * 10) / 10 : 0; };
const T = (r = G.r) => G.T[r] || (G.T[r] = [null, null]);
const dronesLeft = p => { const l = [...ROUNDS[G.r].drones]; for (const d of G.used[p]) l.splice(l.indexOf(d), 1); return l; };
const powLeft = p => ROUNDS[G.r].power.filter(x => !G.pow[p].includes(x));
const rank = g => g.r * 100 + ({ build: 0, battle: 20 + g.n, result: 40, over: 41 }[g.phase]);
const nameOf = p => G.names[p];
function newGame(names, first) { return { id: Math.random().toString(36).slice(2, 9), seed: Math.floor(Math.random() * 1e9), names, first: first ?? (Math.random() < .5 ? 0 : 1), r: 0, n: 0, phase: 'build', T: {}, used: [[], []], pow: [[], []], hist: [] }; }
function save() { if (G) store.set(KEY, G.phase === 'over' ? null : { G, me, solo, skill, draft, at: Date.now(), code: L.code, role: L.role, cid: L.cid, peer: L.peer }); }

/* ---------- the link ----------
   Each game code is a small room on the GreenBlock room server, which passes messages between the two phones.
   The phone taking the shot works out the physics and sends the picture across, so both see the same crash. */
const L = { role: '', code: '', cid: '', peer: '', ch: null, up: false, heard: 0, gen: 0, odd: 0 };
function openRoom(code, role, cid) {
  if (LOCAL) return new Promise(res => { const bc = new BroadcastChannel('ad-' + code), ch = { post: o => bc.postMessage(JSON.stringify(o)), close: () => bc.close() }; bc.onmessage = e => ch.onmsg && ch.onmsg(JSON.parse(e.data)); res(ch); });
  return new Promise((res, rej) => {
    let ws, ok = false; const ch = { post: o => { if (ws.readyState === 1) ws.send(JSON.stringify(o)); }, close: () => { ch.onclose = null; try { ws.close(1000); } catch {} } };
    const timer = setTimeout(() => fail('unreachable'), 7000), fail = w => { if (ok) return; ok = true; clearTimeout(timer); try { ws.close(); } catch {} rej(w); };
    try { ws = new WebSocket(`${ROOMS}/room/${code}?role=${role}&cid=${cid}`); } catch { return fail('unreachable'); }
    ws.onmessage = e => { let d; try { d = JSON.parse(e.data); } catch { return; } if (!ok) { if (d.sys === 'ok') { ok = true; clearTimeout(timer); res(ch); } else fail(d.sys || 'unreachable'); return; } if (ch.onmsg) ch.onmsg(d); };
    ws.onerror = () => fail('unreachable'); ws.onclose = () => { if (!ok) fail('unreachable'); else if (ch.onclose) ch.onclose(); };
  });
}
async function link(role, code, cid, retry) {
  const gen = ++L.gen; if (L.ch) L.ch.close(); Object.assign(L, { role, code, cid, ch: null, up: false });
  const ch = await openRoom(code, role, cid); if (gen !== L.gen) { ch.close(); return; }
  L.ch = ch; L.heard = clock;
  ch.onmsg = d => { if (!d || !d.m || d.to !== (role === 'host' ? 'host' : cid)) return; onMsg(d.m, d.from); };
  ch.onclose = () => { if (gen === L.gen) { L.ch = null; L.up = false; again(); } };
  send({ t: 'hello', name: myName || 'Player', id: G && G.id }); if (retry) send({ t: 'sync', G, ask: 1 });
}
let againT = 0;
function again() { clearTimeout(againT); if (!L.role || solo) return; againT = setTimeout(() => { if (!L.ch && L.role) link(L.role, L.code, L.cid, true).catch(() => again()); }, 1500); }
function send(m) { if (solo || !L.ch) return; if (L.role === 'host') { if (L.peer) L.ch.post({ from: 'host', to: L.peer, m }); } else L.ch.post({ from: L.cid, to: 'host', m }); }
function unlink() { L.gen++; clearTimeout(againT); if (L.ch) { send({ t: 'bye' }); L.ch.close(); } Object.assign(L, { role: '', code: '', cid: '', peer: '', ch: null, up: false }); }
addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { wake(); if (G && L.role && !solo) { L.heard = clock; if (L.ch) send({ t: 'sync', G, ask: 1 }); else again(); } } else save(); });
setInterval(() => {
  if (solo || !L.role) { $('#net').textContent = ''; return; }
  send({ t: 'ping', k: G ? rank(G) : -1 });
  if (!G) return;
  const quiet = clock - L.heard;
  if (quiet > 9 && L.up) L.up = false;
  if (quiet > 14 && L.ch && !LOCAL) { L.heard = clock; const c = L.ch; L.ch = null; c.close(); again(); }
  $('#net').textContent = !L.ch ? 'Reconnecting…' : quiet > 9 ? `Waiting for ${nameOf(1 - me)}’s phone…` : '';
}, 2500);

function onMsg(m, from) {
  if (L.role === 'host') {
    if (!L.peer && m.t === 'hello') L.peer = from;
    if (from !== L.peer) { if (m.t === 'hello') L.ch.post({ from: 'host', to: from, m: { t: 'full' } }); return; }
  }
  const back = !L.up; L.heard = clock; if (m.t !== 'gone' && m.t !== 'bye') L.up = true;
  switch (m.t) {
    case 'hello':
      if (L.role === 'host' && !G) { L.rival = m.name; hostLobby(); send({ t: 'hello', name: myName || 'Player' }); }
      else if (G && L.role === 'host') send({ t: 'start', G });
      else if (!G && L.role === 'guest') { L.rival = m.name; box(`<h2 style="font-size:28px">You’re in</h2><p>Waiting for ${esc(m.name)} to start the battle.</p><button class="cream" data-a="quit">Leave</button>`); }
      break;
    case 'full': unlink(); box('<h2 style="font-size:26px">That battle is full</h2><p>Two players are already in it.</p><button data-a="quit">Back</button>'); break;
    case 'start': if (L.role === 'guest' && (!G || G.id !== m.G.id)) { G = m.G; me = 1; begin(); } else if (G) merge(m.G); break;
    case 'sync': if (G && m.G) { merge(m.G); if (m.ask) send({ t: 'sync', G }); } break;
    case 'ping':
      if (G && back) send({ t: 'sync', G, ask: 1 });
      if (G && m.k > rank(G) && !play && screen !== 'result') { if (++L.odd > 1) { L.odd = 0; send({ t: 'sync', G, ask: 1 }); } } else L.odd = 0; break;
    case 'gone': case 'bye': L.up = false; L.heard = clock - 10;
      if (!G) { if (L.role === 'host') { L.peer = ''; hostLobby(); } else { unlink(); box('<h2 style="font-size:26px">The battle was closed</h2><button data-a="quit">Back</button>'); } }
      else if (m.t === 'bye') $('#net').textContent = `${nameOf(1 - me)} has left`;
      break;
    case 'tower': if (G && m.id === G.id) { T(m.r)[1 - me] = m.st; save(); if (m.r === G.r) bothReady(); } break;
    case 'aim': if (mode === 'watch' && !play && m.n === G.n && m.r === G.r) aim = { ang: m.a, pow: m.p, drone: m.d }; break;
    case 'shot': if (mode === 'watch' && m.n === G.n && m.r === G.r) startPlay(m); else if (G && G.phase === 'battle' && m.r === G.r && m.n === G.n + 1) L.next = [m]; break;
    case 'f': if (play && m.n === play.n) play.q.push(m); else if (L.next && L.next[0].n === m.n) L.next.push(m); break;
    case 'end': if (!G || m.id !== G.id) break; if (play && m.n === play.n && m.r === G.r) play.end = m; else if (L.next && L.next[0].n === m.n) L.next.push(m); else if (m.r === G.r && m.n === G.n && G.phase === 'battle') { play = null; closeShot(m); } break;
    case 'again': if (L.role === 'host' && G && G.phase === 'over') rematch(); break;
  }
}
/* Two copies of the battle: keep whichever has got further. */
function merge(h) {
  if (h.id !== G.id) { if (L.role === 'guest') { G = h; begin(); } return; }
  for (const r in h.T) for (const p of [0, 1]) if (h.T[r][p] && !T(r)[p]) T(r)[p] = h.T[r][p];
  if (rank(h) > rank(G) && !(G.phase === 'result' && h.r > G.r) && !play) { G = JSON.parse(JSON.stringify(h)); save(); route(); }
  else if (G.phase === 'build') bothReady();
}

/* ---------- menus ---------- */
function box(html) { $('#lobbyBox').innerHTML = html; show('lobby'); }
function hostLobby() {
  box(`<p class="small" style="margin:0">Give the other player this code</p><h2 style="font-size:72px;line-height:78px;letter-spacing:.08em;color:#0b6672">${L.code}</h2>
  <p style="margin:4px 0 14px">${L.peer ? `${esc(L.rival || 'Your rival')} is here.` : 'Waiting for them to join…'}</p><div style="display:flex;gap:12px;justify-content:center"><button class="cream" data-a="quit">Cancel</button><button data-a="go" ${L.peer ? '' : 'disabled'}>Start battle</button></div>`);
}
async function host(n = 0) {
  solo = false; G = null; L.peer = ''; L.rival = ''; const A = 'ABCDEFGHJKMNPQRSTUVWXYZ'; let code = ''; for (let i = 0; i < 4; i++) code += A[Math.floor(Math.random() * A.length)];
  box('<h2 style="font-size:26px">Setting up…</h2><button class="cream" data-a="quit">Cancel</button>');
  try { await link('host', code, 'host'); if (L.role === 'host') hostLobby(); }
  catch (why) { if (!L.role) return; if (why === 'taken' && n < 4) return host(n + 1); L.role = ''; box('<h2 style="font-size:26px">Can’t reach the game server</h2><p>Check your connection and try again. Solo play still works.</p><button data-a="quit">Back</button>'); }
}
function joinForm(msg = '') {
  box(`<h2 style="font-size:28px">Join a battle</h2><p style="margin:6px 0 12px">${msg || 'Type the four letters from the other phone.'}</p><input id="code" maxlength="4" aria-label="Game code" autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false" style="text-align:center;font-size:34px;height:58px;letter-spacing:.2em;text-transform:uppercase"><div style="display:flex;gap:12px;justify-content:center;margin-top:16px"><button class="cream" data-a="quit">Cancel</button><button data-a="join">Join</button></div>`);
}
async function join(code) {
  solo = false; G = null; L.peer = 'host'; box('<h2 style="font-size:26px">Joining…</h2><button class="cream" data-a="quit">Cancel</button>');
  const cid = 'c' + Math.random().toString(36).slice(2, 10).padEnd(8, '0');
  try { await link('guest', code, cid); }
  catch (why) { if (!L.role) return; L.role = ''; joinForm(why === 'noroom' ? `Nobody is hosting ${esc(code)}. Check the code.` : why === 'full' ? 'That battle is full.' : 'Can’t reach the game server. Try again.'); }
}
function soloForm() { box('<h2 style="font-size:28px">Play the computer</h2><p style="margin:6px 0 14px">How good should it be?</p><div style="display:flex;gap:10px;justify-content:center"><button class="cream" data-k="0">Easy</button><button data-k="1">Normal</button><button class="gold" data-k="2">Hard</button></div><p style="margin:18px 0 0"><button class="cream" data-a="quit">Back</button></p>'); }
function title() {
  unlink(); G = null; sim = play = null; mode = ''; tower = []; $('#big').textContent = ''; show('title');
  const s = store.get(KEY), ok = s && s.G && Date.now() - s.at < 12 * 3600e3; $('#bResume').hidden = !ok; $('#bHelp').hidden = ok;
}
function resume() {
  const s = store.get(KEY); if (!s) return title(); ({ G, me, solo, skill } = s); draft = s.draft || []; nextId = 1 + Math.max(0, ...draft.map(p => p.i)); L.peer = s.peer;
  if (!solo) { Object.assign(L, { role: s.role, code: s.code, cid: s.cid }); link(s.role, s.code, s.cid, true).catch(() => again()); }
  route();
}
$('#lobbyBox').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const a = b.dataset.a;
  if (a === 'quit') title(); if (a === 'join') { const c = $('#code').value.trim().toUpperCase(); if (/^[A-Z]{4}$/.test(c)) { $('#code').blur(); join(c); } else joinForm('The code is four letters.'); }
  if (a === 'go' && L.peer) { G = newGame([myName || 'Player 1', L.rival || 'Player 2']); me = 0; send({ t: 'start', G }); begin(); }
  if (b.dataset.k) { skill = +b.dataset.k; solo = true; me = 0; G = newGame([myName || 'You', 'Computer']); begin(); }
});
$('#bHost').onclick = () => host(); $('#bJoin').onclick = () => joinForm(); $('#bSolo').onclick = soloForm; $('#bResume').onclick = resume;
$('#bHelp').onclick = () => show('help'); $('#bHelpOk').onclick = () => show('title');
$('#name').value = myName; $('#name').oninput = e => { myName = e.target.value.trim(); store.set(KEY + '-name', myName); };
const soundLabel = () => $('#bSound').textContent = mute ? 'Sound off' : 'Sound on'; soundLabel();
$('#bSound').onclick = () => { mute = !mute; store.set(KEY + '-mute', mute); soundLabel(); };
$('#bMenu').onclick = () => { const was = screen; box(`<h2 style="font-size:28px">Paused</h2><p style="margin:8px 0 14px">${solo ? 'You can resume this battle later from the title screen.' : 'If you leave, you can both resume later from the title screen.'}</p><div style="display:flex;gap:12px;justify-content:center"><button class="cream" id="mQuit">Leave</button><button id="mBack">Carry on</button></div>`);
  $('#mBack').onclick = () => { if (G.phase === 'build' && was === 'battle') route(); else show(was === 'battle' && G.phase !== 'battle' ? 'result' : was); }; $('#mQuit').onclick = () => { save(); title(); }; };

/* ---------- rounds ---------- */
function begin() { draft = []; save(); route(); }
function route() {                    // go to whichever screen the battle is up to
  sim = play = null; aim = null; cpu = null; $('#big').textContent = '';
  if (G.phase === 'build') { if (T()[me]) waitTower(); else draft.length ? buildScreen() : intro(); }
  else if (G.phase === 'battle') battle(); else result();
}
const icon = (k, h) => `<img src="${ART.uri(k)}" alt="" style="height:${h}px">`;
function intro() {
  const R = ROUNDS[G.r], n = {}; R.drones.forEach(d => n[d] = (n[d] || 0) + 1); mode = '';
  $('#introBox').innerHTML = `<h2 style="font-size:30px;line-height:34px">Round ${G.r + 1}: ${R.name}</h2><div class="small" style="color:#0b6672">${R.where}</div>
  <p style="margin:8px 0 0;font-size:15.5px;line-height:21px">${R.fact}</p>
  <div style="display:flex;gap:12px;margin:10px 0 0;flex-wrap:wrap">${Object.keys(n).map(d => `<div style="display:flex;flex-direction:column;align-items:center;width:112px;font-size:13px;line-height:16px;text-align:center">${icon(d, 46)}<span>${DRONE[d].name} ×${n[d]}</span><span style="color:#0b6672">${DRONE[d].tap || 'Crashes into things'}</span></div>`).join('')}</div>
  <p class="small" style="margin:10px 0 0">${R.power.length ? `Power-up: ${R.power.map(p => `${POWER[p].name} (${POWER[p].about.toLowerCase()})`).join('; ')}. ` : ''}${R.wind ? 'Watch the wind. ' : ''}${R.storm ? 'Sandstorm: short aiming line. ' : ''}<span style="color:#0b6672">${R.tip}</span></p>
  <button id="bGo" style="margin-top:12px">Build your tower</button>`;
  $('#bGo').onclick = () => { draft = []; nextId = 1; buildScreen(); }; show('intro');
}

/* ---------- building ---------- */
const BX = 272, BG = 296;             // where the build area sits on screen
function buildScreen() { mode = ''; sel = null; drag = null; show('build'); $('#bWhere').textContent = `Round ${G.r + 1}: ${ROUNDS[G.r].name}`; trayDraw(); }
const TRAY = ['plank', 'post', 'crate', 'steel', 'bag', 'tnt', 'jar', 'man'];
function trayDraw() {
  const c = AD.left(G.r, draft), need = AD.mustLeft(G.r, draft), nn = [];
  $('#tray').innerHTML = TRAY.map(k => `<div class="cell ${c[k] ? '' : 'none'} ${need[k] ? 'must' : ''}" data-k="${k}"><img src="${ART.uri(k === 'man' ? 'man3' : k)}" alt=""><span>${PART[k].name} ×${c[k]}</span></div>`).join('');
  if (need.man) nn.push(`${need.man} ${need.man > 1 ? 'men' : 'man'}`); if (need.tnt) nn.push(`${need.tnt} TNT`); if (need.jar) nn.push(`${need.jar} oil jar${need.jar > 1 ? 's' : ''}`);
  $('#bNeed').textContent = nn.length ? 'Still to place: ' + nn.join(', ') : ''; $('#bReady').disabled = !!nn.length;
  const s = draft.find(p => p.i === sel); $('#edit').style.display = s ? 'flex' : 'none'; $('#bTurn').style.display = s && PART[s.k].spin ? '' : 'none';
}
$('#tray').addEventListener('pointerdown', e => {
  const c = e.target.closest('.cell'); if (!c || mode === 'shake') return; e.preventDefault(); const k = c.dataset.k; if (!AD.left(G.r, draft)[k]) return SFX.no();
  const p = { i: nextId++, k, x: 0, y: 0 }; if (k === 'man') { const used = draft.filter(q => q.k === 'man').map(q => q.m); p.m = [0, 1, 2, 3, 4].find(m => !used.includes(m)); }
  sel = null; startDrag(e, p, false);
});
function startDrag(e, p, old) { drag = { id: e.pointerId, p, old, lift: e.pointerType === 'mouse' ? 0 : 30, x0: e.clientX, y0: e.clientY, moved: !old, dx: 0, dy: 0, was: { ...p } }; if (old) { const a = at(e); drag.dx = p.x + BX - a.x; drag.dy = BG - p.y - a.y; drag.lift = 0; } moveDrag(e); }
function moveDrag(e) {
  const d = drag; if (Math.hypot(e.clientX - d.x0, e.clientY - d.y0) > 7) d.moved = true; if (!d.moved) return;
  const a = at(e); d.sx = a.x + d.dx; d.sy = a.y + d.dy - d.lift; const over = a.y < 300 && d.sx > BX - 50 && d.sx < BX + AREA_W + 50;
  d.fit = over ? AD.fit({ ...d.p, x: d.sx - BX, y: BG - d.sy }, draft.filter(q => q !== d.p)) : null;
}
function endDrag() {
  const d = drag; drag = null; if (!d) return;
  if (!d.moved) { sel = sel === d.p.i ? null : d.p.i; trayDraw(); return; }
  if (d.fit) { Object.assign(d.p, d.fit); if (!d.old) draft.push(d.p); SFX.put(); } else if (d.old) { draft = draft.filter(q => q !== d.p); SFX.no(); }
  AD.settle(draft); save(); trayDraw();
}
$('#bTurn').onclick = () => { const p = draft.find(q => q.i === sel); if (!p) return; const q = { ...p, r: p.r ? 0 : 1 }, low = AD.box(p).b; q.y = low + AD.dims(q).h / 2; const f = AD.fit(q, draft.filter(o => o !== p)); if (!f) return SFX.no(); Object.assign(p, f); AD.settle(draft); SFX.put(); save(); trayDraw(); };
$('#bOut').onclick = () => { draft = draft.filter(q => q.i !== sel); sel = null; AD.settle(draft); save(); trayDraw(); };
$('#bClear').onclick = () => { if (mode === 'shake') return; draft = []; sel = null; save(); trayDraw(); };
$('#bQuick').onclick = () => { if (mode === 'shake') return; const q = AD.quickBuild(G.r); if (!q) return SFX.no(); draft = q; nextId = 1 + Math.max(...q.map(p => p.i)); sel = null; SFX.put(); save(); trayDraw(); };
$('#bReady').onclick = () => { if (mode === 'shake' || $('#bReady').disabled) return; sel = null; trayDraw(); mode = 'shake'; sim = new Sim(draft, null); big('Shake test…', 9); };
function shaken() {
  const s = sim; sim = null; mode = '';
  if (!s.stood) { SFX.no(); big('It moved too much. Make it steadier.', 2.6); return; }
  SFX.win(); big('It stands!', 1.5); const st = s.snapshot(); T()[me] = st; draft = []; send({ t: 'tower', id: G.id, r: G.r, st });
  if (solo) T()[1] = AD.quickBuild(G.r); save(); waitTower();
}
function waitTower() { if (T()[0] && T()[1]) return bothReady(); tower = T()[me]; mode = 'wait'; show('battle'); hud(); }
function bothReady() { if (G.phase !== 'build' || !T()[0] || !T()[1] || mode === 'shake') return; G.phase = 'battle'; G.n = 0; G.used = [[], []]; G.pow = [[], []]; save(); battle(); }

/* ---------- battle ---------- */
function battle() { show('battle'); lastStats = null; turn(); }
function turn() {
  const s = shooter(), who = 1 - s; sim = play = null; aim = null; shots = []; tower = T()[who]; bits = []; pickP = ''; cam = 1;
  if (AD.alive(T()[0]) === 0 || AD.alive(T()[1]) === 0 || G.n >= 10) return endRound();
  pickD = dronesLeft(s)[0];
  if (s === me) { mode = 'aim'; SFX.turn(); } else if (solo) { mode = 'think'; cpu = { n: 0, best: null, t: 0 }; } else { mode = 'watch'; if (L.next && L.next[0].n === G.n && L.next[0].r === G.r) { const q = L.next; L.next = null; startPlay(q[0]); for (const m of q.slice(1)) m.t === 'end' ? play.end = m : play.q.push(m); } }
  hud();
}
function hud() {
  for (const p of [0, 1]) { const side = p === me ? 0 : 1, t = T()[p] || [], el = $('#s' + side); let h = ''; const men = t.filter(q => q.k === 'man').sort((a, b) => a.m - b.m);
    for (const q of men) h += `<img src="${ART.uri((q.d ? 'dead' : 'man') + q.m)}" alt="" style="opacity:${q.d ? .45 : 1}">`; el.innerHTML = `<b>${esc(p === me ? (solo ? 'You' : nameOf(p)) : nameOf(p))}</b><i>${h}</i>`; }
  const mine = mode === 'aim' || (mode === 'fly' && shooter() === me), them = nameOf(1 - me);
  $('#banner').textContent = mode === 'wait' ? `Waiting for ${them}` : mode === 'hold' ? `Shot ${G.n} of 10` : mine ? (mode === 'aim' ? 'Your shot' : 'In flight') : mode === 'think' ? `${them} is aiming` : play || mode === 'fly' ? `${them} fires` : `${them} is aiming`;
  const w = G.phase === 'battle' && mode !== 'hold' ? windNow() : 0; $('#wind').textContent = w ? `Wind ${w > 0 ? '→' : '←'} ${Math.abs(w).toFixed(1)} m/s²` : '';
  $('#pick').innerHTML = mode === 'aim' ? dronesLeft(me).map((d, i) => `<button data-i="${i}" data-d="${d}" class="${d === pickD && dronesLeft(me).indexOf(d) === i ? 'sel' : ''}" aria-label="${DRONE[d].name}"><img src="${ART.uri(d)}" alt=""></button>`).join('') : '';
  $('#pow').innerHTML = mode === 'aim' ? powLeft(me).map(p => `<button data-p="${p}" class="${pickP === p ? 'sel' : ''}">${POWER[p].name}</button>`).join('') : '';
  $('#stats').textContent = mode === 'hold' && lastStats ? lastStats : ''; $('#read').textContent = mode === 'aim' ? 'Pull back anywhere, then let go' : '';
}
$('#pick').addEventListener('click', e => { const b = e.target.closest('button'); if (b && mode === 'aim') { pickD = b.dataset.d; hud(); big(DRONE[pickD].name + (DRONE[pickD].tap ? ': ' + DRONE[pickD].tap.toLowerCase() : ': crashes into things'), 1.4); } });
$('#pow').addEventListener('click', e => { const b = e.target.closest('button'); if (b && mode === 'aim') { pickP = pickP === b.dataset.p ? '' : b.dataset.p; hud(); if (pickP) big(POWER[pickP].about, 1.4); } });
function pull(e) { const a = at(e), dx = aim.x0 - a.x, dy = a.y - aim.y0, len = Math.hypot(dx, dy); aim.pow = Math.min(1, len / 100); if (len > 3) aim.ang = Math.max(-.45, Math.min(1.48, dx < 0 ? (dy > 0 ? 1.48 : -.45) : Math.atan2(dy, dx))); 
  $('#read').textContent = aim.pow > .2 ? `${(aim.pow * AD.VMAX).toFixed(1)} m/s at ${Math.round(aim.ang * 180 / Math.PI)}°` : 'Pull back further';
  if (clock - (aim.sent || 0) > .12) { aim.sent = clock; send({ t: 'aim', r: G.r, n: G.n, a: +aim.ang.toFixed(3), p: +aim.pow.toFixed(3), d: pickD }); } }
function launch(shot) {
  shot = { drone: shot.drone, ang: +shot.ang.toFixed(4), pow: +shot.pow.toFixed(4), wind: windNow(), power: shot.power || '', taps: shot.taps };
  tapsDue = shot.taps ? [...shot.taps] : []; sim = new Sim(tower, shot); aim = null; mode = 'fly'; acc = 0; sentB = new Map(); SFX.twang(); buzz(true); big('', 0);
  for (const p of tower) sentB.set(p.i, ''); send({ t: 'shot', r: G.r, n: G.n, shot: { drone: shot.drone, power: shot.power } }); hud();
}
let acc = 0, sentB = new Map(), evQ = [];
const PK = ['drone', 'mini', 'missile', 'ball'];
function projNow() { return sim.proj.map(b => { const q = b.getPosition(), v = b.getLinearVelocity(), P = b.p; let a = b.getAngle(); if (!P.hit) { P.va = Math.atan2(v.y, v.x) * (P.kind === 'missile' ? 1 : P.kind === 'ball' ? 0 : .5) - a; } a += P.va || 0; return { id: P.id, k: P.kind, x: q.x * 24, y: q.y * 24, a, f: (P.boost && !P.hit ? 1 : 0) | (P.mag > 0 ? 2 : 0) | (P.hit ? 4 : 0) }; }); }
function runSim(dt) {
  acc = Math.min(acc + dt, .1);
  while (acc >= DT && !sim.done) {
    acc -= DT; if (tapsDue.length && sim.t >= tapsDue[0]) { sim.tap(); tapsDue.shift(); }
    sim.step(); const ev = sim.events.splice(0); ev.forEach(happen); evQ.push(...ev);
    if (sim.shot && !solo && (sim.n % 4 === 0 || sim.done)) {
      const b = [], gone = []; for (const [i, o] of sim.bodies) { const q = o.getPosition(), v = [i, Math.round(q.x * 240), Math.round(q.y * 240), Math.round(o.getAngle() * 100), o.o.d], s = v.join(); if (sentB.get(i) !== s) { sentB.set(i, s); b.push(v); } }
      for (const i of [...sentB.keys()]) if (!sim.bodies.has(i)) { gone.push(i); sentB.delete(i); }
      send({ t: 'f', n: G.n, k: sim.n, b, g: gone, p: projNow().map(p => [p.id, PK.indexOf(p.k), Math.round(p.x), Math.round(p.y), Math.round(p.a * 100), p.f]), e: evQ.splice(0) });
    }
  }
  view = new Map(); for (const [i, b] of sim.bodies) { const q = b.getPosition(); view.set(i, { k: b.o.k, r: b.o.r, m: b.o.m, d: b.o.d, x: q.x * 24, y: q.y * 24, a: b.getAngle(), hp: b.o.hp }); }
  shots = sim.shot ? projNow() : [];
  if (sim.done) { if (!sim.shot) return shaken(); const s = sim, end = { t: 'end', id: G.id, r: G.r, n: G.n, drone: s.shot.drone, power: s.shot.power, st: s.snapshot(), stats: s.stats }; closeShot(end); send(end); }
}
/* Watching: play the other phone's shot back a quarter of a second behind, smoothly. */
function startPlay(m) { play = { n: m.n, shot: m.shot, q: [], t: -.25, last: 0, end: null, items: new Map(tower.map(p => [p.i, { k: p.k, r: p.r, m: p.m, d: p.d, hp: p.hp, x: p.x + X0, y: p.y, a: p.a || 0 }])), pr: new Map(), wait: 0 }; pickD = m.shot.drone; aim = null; SFX.twang(); buzz(true); hud(); }
function runPlay(dt) {
  const P = play, STEP = 4 / 60; const ready = P.q.length ? P.q[P.q.length - 1].k / 60 : P.last; P.t = Math.min(P.t + dt, ready);
  while (P.q.length && P.t >= P.q[0].k / 60 - STEP) {
    const f = P.q.shift(); P.last = f.k / 60; f.g.forEach(i => P.items.delete(i));
    for (const [i, x, y, a, d] of f.b) { const o = P.items.get(i); if (o) { Object.assign(o, { x0: o.x, y0: o.y, a0: o.a, x1: x / 10, y1: y / 10, a1: a / 100, ts: P.last - STEP, d }); } }
    const seen = new Set(); for (const [id, k, x, y, a, fl] of f.p) { seen.add(id); let o = P.pr.get(id); if (!o) { o = { id, k: PK[k], x, y, a: a / 100 }; P.pr.set(id, o); } Object.assign(o, { x0: o.x, y0: o.y, a0: o.a, x1: x, y1: y, a1: a / 100, ts: P.last - STEP, f: fl }); }
    for (const id of [...P.pr.keys()]) if (!seen.has(id)) P.pr.delete(id); f.e.forEach(happen);
  }
  for (const m of [P.items, P.pr]) for (const o of m.values()) if (o.ts != null) { const u = Math.max(0, Math.min(1, (P.t - o.ts) / STEP)); o.x = o.x0 + (o.x1 - o.x0) * u; o.y = o.y0 + (o.y1 - o.y0) * u; o.a = o.a0 + (o.a1 - o.a0) * u; }
  view = P.items; shots = [...P.pr.values()];
  if (P.end && !P.q.length && P.t >= P.last) { const e = P.end; play = null; closeShot(e); }
}
function closeShot(m) {
  const s = shooter(), who = 1 - s, before = AD.alive(T()[who]); buzz(false);
  T()[who] = m.st; G.used[s].push(m.drone); if (m.power) G.pow[s].push(m.power); G.n++; const lost = before - AD.alive(m.st);
  sim = play = null; shots = []; tower = m.st; mode = 'hold'; holdT = 2.6; const q = m.stats;
  lastStats = `Launched at ${q.v.toFixed(1)} m/s, ${Math.round(q.deg)}°. Peak ${q.top.toFixed(1)} m.` + (q.hitv ? ` Hit at ${q.hitv.toFixed(1)} m/s.` : '');
  big(lost ? `${lost} ${lost > 1 ? 'men' : 'man'} down` : q.hitv ? 'No men hit' : 'Missed', 2.2); save(); hud();
}
function endRound() {
  const l = [AD.alive(T()[0]), AD.alive(T()[1])]; G.hist.push({ l, w: l[0] === l[1] ? -1 : l[0] > l[1] ? 0 : 1 }); G.phase = G.r === 4 ? 'over' : 'result'; save(); result();
}
function result() {
  const last = G.hist[G.hist.length - 1], wins = [0, 1].map(p => G.hist.filter(h => h.w === p).length), sum = [0, 1].map(p => G.hist.reduce((a, h) => a + h.l[p], 0)); mode = 'done'; tower = T()[1 - me] || [];
  const over = G.phase === 'over', champ = wins[0] !== wins[1] ? (wins[0] > wins[1] ? 0 : 1) : sum[0] !== sum[1] ? (sum[0] > sum[1] ? 0 : 1) : -1, who = over ? champ : last.w;
  const say = who < 0 ? (over ? 'The battle is a draw' : 'Round drawn') : who === me ? (over ? 'You win the battle!' : 'You win the round') : `${esc(nameOf(who))} wins the ${over ? 'battle' : 'round'}`; if (who === me) SFX.win();
  const row = p => `<tr><td>${esc(p === me && solo ? 'You' : nameOf(p))}</td>${[0, 1, 2, 3, 4].map(r => { const h = G.hist[r]; return `<td style="${h && h.w === p ? 'background:#ffd23f;border-radius:8px' : ''}">${h ? h.l[p] : '–'}</td>`; }).join('')}<td>${sum[p]}</td><td>${wins[p]}</td></tr>`;
  $('#resultBox').innerHTML = `<h2 style="font-size:34px;line-height:40px">${say}</h2><p class="small" style="margin:4px 0 8px">Men left after each round. The winner’s score is in gold.</p><table><tr><th></th><th>1</th><th>2</th><th>3</th><th>4</th><th>5</th><th>Men</th><th>Rounds</th></tr>${row(me)}${row(1 - me)}</table>
  <div style="margin-top:14px;display:flex;gap:12px;justify-content:center">${over ? '<button class="cream" id="rQuit">Finish</button><button id="rNext">Play again</button>' : `<button id="rNext">Next: ${ROUNDS[G.r + 1].name}</button>`}</div>`;
  show('result'); $('#big').textContent = '';
  $('#rNext').onclick = () => { if (!over) { nextRound(); return; } if (solo) { G = newGame(G.names, 1 - G.first); begin(); } else if (L.role === 'host') rematch(); else { send({ t: 'again' }); $('#rNext').disabled = true; $('#rNext').textContent = 'Asking…'; } };
  if (over) $('#rQuit').onclick = title;
}
function nextRound() { G.r++; G.n = 0; G.phase = 'build'; G.used = [[], []]; G.pow = [[], []]; draft = []; save(); route(); }
function rematch() { G = newGame(G.names, 1 - G.first); send({ t: 'start', G }); begin(); }

/* the computer thinks one idea per frame, then pulls back and fires */
function think(dt) {
  const c = cpu, N = [1, 3, 8][skill]; c.t += dt;
  if (c.n < N) { const s = AD.idea(tower, dronesLeft(1), powLeft(1), windNow(), skill), v = N > 1 ? AD.trial(tower, { ...s }) : 0; if (!c.best || v > c.best.v) c.best = { s, v }; c.n++; c.t = Math.min(c.t, .3); return; }
  const s = c.best.s, u = Math.min(1, Math.max(0, (c.t - .5) / 1.1)); pickD = s.drone; aim = { ang: s.ang * u + .5 * (1 - u), pow: s.pow * u, drone: s.drone }; if (c.t > 2) { cpu = null; launch(s); }
}

/* ---------- touch ---------- */
cv.addEventListener('pointerdown', e => {
  e.preventDefault(); const a = at(e);
  if (screen === 'build' && mode !== 'shake' && !drag) {
    const x = a.x - BX, y = BG - a.y; let hit = null, bd = 14; for (const p of draft) { const b = AD.box(p), d = Math.max(b.l - x, x - b.r, b.b - y, y - b.t, 0); if (d < bd) { bd = d; hit = p; } }
    if (hit) startDrag(e, hit, true); else if (sel) { sel = null; trayDraw(); }
  } else if (screen === 'battle') {
    if (mode === 'aim' && !aim) { aim = { id: e.pointerId, x0: a.x, y0: a.y, ang: .5, pow: 0, drone: pickD, mine: 1 }; }
    else if (mode === 'fly' && shooter() === me && sim) { if (sim.tap()) SFX.tap(); }
  }
});
addEventListener('pointermove', e => { if (drag && e.pointerId === drag.id) moveDrag(e); else if (aim && aim.mine && e.pointerId === aim.id) pull(e); });
addEventListener('pointerup', e => { if (drag && e.pointerId === drag.id) { moveDrag(e); endDrag(); } else if (aim && aim.mine && e.pointerId === aim.id) { pull(e); if (aim.pow > .2) launch({ drone: pickD, ang: aim.ang, pow: aim.pow, power: pickP }); else { aim = null; $('#read').textContent = 'Pull back anywhere, then let go'; } } });
addEventListener('pointercancel', e => { if (drag && e.pointerId === drag.id) { const d = drag; drag = null; if (d.old) Object.assign(d.p, d.was); trayDraw(); } if (aim && aim.mine && e.pointerId === aim.id) { aim = null; $('#read').textContent = 'Pull back anywhere, then let go'; } });
document.addEventListener('touchmove', e => e.preventDefault(), { passive: false }); document.addEventListener('gesturestart', e => e.preventDefault()); document.addEventListener('dblclick', e => e.preventDefault());

/* ---------- drawing ---------- */
function happen(e) {
  const add = (n, f) => { for (let i = 0; i < n && bits.length < 260; i++) bits.push(f(i)); }, r = (a, b) => a + Math.random() * (b - a);
  if (e.e === 'boom') { SFX.boom(e.R); jolt = Math.min(12, e.R / 9); flash.push({ x: e.x, y: e.y, R: e.R, t: 0 });
    add(16, () => ({ x: e.x + r(-10, 10), y: e.y + r(-10, 10), vx: r(-70, 70), vy: r(10, 110), g: -20, r: r(8, 20), grow: 18, c: ['#5a4a46', '#7d6a62', '#3b3230'][Math.floor(r(0, 3))], t: 0, l: r(.7, 1.5), o: .75 }));
    add(18, () => ({ x: e.x, y: e.y, vx: r(-260, 260), vy: r(0, 300), g: 420, r: r(1.5, 3.5), c: '#ffcf5a', t: 0, l: r(.3, .8), o: 1 }));
    if (e.f) add(22, () => ({ x: e.x + r(-26, 26), y: e.y + r(-14, 6), vx: r(-20, 20), vy: r(30, 110), g: -30, r: r(6, 12), grow: -6, c: ['#ff7a2f', '#ffb52e', '#e4442d'][Math.floor(r(0, 3))], t: -r(0, .5), l: r(.5, 1.2), o: .9 })); }
  if (e.e === 'break') { SFX.crack(); add(10, () => ({ x: e.x + r(-20, 20), y: e.y + r(-12, 12), vx: r(-110, 110), vy: r(20, 170), g: 500, r: r(3, 8), sq: r(2, 4), a: r(0, 6), va: r(-9, 9), c: r(0, 1) > .5 ? '#c08045' : '#8d5427', t: 0, l: r(.7, 1.3), o: 1 })); }
  if (e.e === 'hit') { SFX.hit(e.s); buzz(false); jolt = Math.max(jolt, e.s / 6); add(8, () => ({ x: e.x, y: e.y, vx: r(-90, 90), vy: r(0, 120), g: 200, r: r(2, 5), grow: 8, c: '#d8c3a5', t: 0, l: r(.3, .7), o: .7 })); }
  if (e.e === 'die') { SFX.die(); add(7, () => ({ x: e.x, y: e.y, vx: r(-50, 50), vy: r(10, 60), g: -10, r: r(3, 6), grow: 10, c: '#d9cdbd', t: 0, l: r(.4, .8), o: .6 })); }
  if (e.e === 'puff') add(8, () => ({ x: e.x, y: e.y, vx: r(-30, 30), vy: r(10, 60), g: -20, r: r(5, 9), grow: 14, c: '#6d6461', t: 0, l: r(.5, 1), o: .6 }));
  if (e.e === 'tap') { SFX.tap(); add(8, () => ({ x: e.x, y: e.y, vx: r(-90, 20), vy: r(-40, 40), g: 0, r: r(3, 6), grow: 10, c: '#fff', t: 0, l: .35, o: .8 })); }
}
function sprite(k, x, y, a, s = 1) { const p = ART.pics[k]; if (!p) return; ctx.save(); ctx.translate(x, y); if (a) ctx.rotate(-a); ctx.drawImage(p.c, p.x * s, p.y * s, p.w * s, p.h * s); ctx.restore(); }
function piece(p, ox, g) {                 // p.x,p.y centre, y up
  const x = p.x + ox, y = g - p.y;
  if (p.k === 'man') { const d = PART.man.h / 2; ctx.save(); ctx.translate(x, y); if (p.a) ctx.rotate(-p.a); ctx.translate(0, d); sprite((p.d ? 'dead' : 'man') + p.m, 0, 0, 0, .64); ctx.restore(); return; }
  const n = ART.pics[p.k + (p.r ? '_r' : '')]; if (!n) return; ctx.save(); ctx.translate(x, y); if (p.a) ctx.rotate(-p.a); ctx.drawImage(n.c, -n.w / 2, -n.h / 2, n.w, n.h);
  if (p.hp != null && p.hp < PART[p.k].hp * .7 && PART[p.k].wood) { ctx.strokeStyle = '#3a1c10'; ctx.lineWidth = 1.6; ctx.beginPath(); const w = n.w / 2, h = n.h / 2; ctx.moveTo(-w * .3, -h); ctx.lineTo(-w * .05, -h * .2); ctx.lineTo(-w * .2, h * .25); ctx.lineTo(w * .15, h); ctx.stroke(); } ctx.restore();
}
function backdrop(name, g) {
  const col = ART.GROUND[name][1], p = ART.pics[name], gy = OY + g * S, c = Math.max(W / 844, gy / 330);
  ctx.fillStyle = ART.SKYTOP[name]; ctx.fillRect(0, 0, W, gy); ctx.fillStyle = col; ctx.fillRect(0, gy - 1, W, H); if (p) ctx.drawImage(p.c, (W - 844 * c) / 2, gy - 330 * c, 844 * c, 390 * c); ctx.fillStyle = col; ctx.fillRect(0, gy + 58 * c, W, H);
}
function slingArt(g, front, dp) {
  ctx.save(); ctx.translate(SLING.x, g); ctx.lineCap = ctx.lineJoin = 'round'; const tip = SLING.y + 4;
  if (!front) { ctx.strokeStyle = '#6b3a1c'; ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -44); ctx.lineTo(-19, -tip); ctx.moveTo(0, -44); ctx.lineTo(19, -tip); ctx.stroke(); ctx.strokeStyle = '#a8693a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-3, 0); ctx.lineTo(-3, -44); ctx.lineTo(-21, -tip + 2); ctx.stroke(); }
  ctx.strokeStyle = front ? '#7a2b20' : '#4a1a16'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(front ? -19 : 19, -tip + 6); if (dp) ctx.lineTo(dp.x - SLING.x - 8, -dp.y); else ctx.quadraticCurveTo(0, -tip + 18, front ? 0 : 0, -tip + 16); ctx.stroke(); ctx.restore();
}
function dots(x0, ang, pow, wind, secs, g) { const pts = AD.path(ang, pow, wind, secs); pts.forEach((p, i) => { ctx.globalAlpha = Math.max(.25, 1 - i / pts.length * .8); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p.x, g - p.y, 4.6 - 2 * i / pts.length, 0, 7); ctx.fill(); }); ctx.globalAlpha = 1; }
let prev = 0;
function frame(now) {
  requestAnimationFrame(frame); now /= 1000; const dt = Math.min(.05, now - prev || 0); clock += now - prev || 0; prev = now;
  const paused = screen === 'lobby' && solo;
  if (!paused) {
    if (sim) runSim(dt); else if (play) runPlay(dt); else if (mode === 'think') think(dt); else if (mode === 'hold' && (holdT -= dt) <= 0) turn();
  }
  if (bigT > 0 && (bigT -= dt) <= 0) $('#big').textContent = ''; jolt *= Math.pow(.02, dt); if (jolt < .2) jolt = 0;
  const lead = shots.find(p => p.k === 'drone' || p.k === 'mini'), wantTap = mode === 'fly' && sim && sim.shot && shooter() === me && sim.canTap();
  if (wantTap && bigT <= 0) $('#big').textContent = DRONE[sim.shot.drone].tap + (sim.shot.drone === 'stinger' ? ` (${sim.taps} left)` : ''); else if (bigT <= 0 && mode !== 'aim') $('#big').textContent = '';
  const z = lead && !(lead.f & 4) ? Math.min(1, 262 / Math.max(1, lead.y)) : 1; cam += (Math.max(.42, z) - cam) * Math.min(1, dt * 7);

  ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.clearRect(0, 0, W, H);
  const R = G ? ROUNDS[G.r] : ROUNDS[0], building = screen === 'build', g = building ? BG : 330;
  backdrop(R.scene, g);
  ctx.save(); ctx.translate(OX, OY); ctx.scale(S, S); if (jolt) ctx.translate((Math.random() - .5) * jolt, (Math.random() - .5) * jolt);
  if (building) {
    ctx.fillStyle = '#ffffff99'; for (let x = 0; x <= AREA_W; x += 25) for (let y = 0; y <= AREA_H; y += 25) ctx.fillRect(BX + x - 1, BG - y - 1, 2, 2);
    if (sim) for (const p of view.values()) piece(p, BX, BG);
    else {
      for (const p of draft) if (!(drag && drag.moved && drag.p === p)) { piece(p, BX, BG); if (p.i === sel) { const b = AD.box(p); ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3; ctx.strokeRect(BX + b.l - 3, BG - b.t - 3, b.r - b.l + 6, b.t - b.b + 6); } }
      if (drag && drag.moved) { if (drag.fit) { const b = AD.box(drag.fit); ctx.globalAlpha = .45; piece(drag.fit, BX, BG); ctx.globalAlpha = 1; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.setLineDash([6, 4]); ctx.strokeRect(BX + b.l - 2, BG - b.t - 2, b.r - b.l + 4, b.t - b.b + 4); ctx.setLineDash([]); } }
    }
    ctx.restore(); ctx.fillStyle = '#3a1c22'; ctx.fillRect(0, OY + 298 * S, W, H); ctx.save(); ctx.translate(OX, OY); ctx.scale(S, S);
    if (drag && drag.moved && !sim) { ctx.globalAlpha = .9; piece({ ...drag.p, x: drag.sx, y: -drag.sy, a: 0 }, 0, 0); ctx.globalAlpha = 1; }
  } else if (screen === 'battle' || (screen === 'lobby' && G) || screen === 'result') {
    const own = mode === 'wait'; ctx.translate(422 * (1 - cam), g * (1 - cam)); ctx.scale(cam, cam);
    const live = sim || play, wind = G.phase === 'battle' && !own && mode !== 'done' ? windNow() : 0; let dp = null;
    if (aim) dp = { x: SLING.x - Math.cos(aim.ang) * aim.pow * 72, y: SLING.y - Math.sin(aim.ang) * aim.pow * 72 };
    if (!own && mode !== 'done') slingArt(g, false, dp);
    if (live) for (const p of view.values()) piece(p, 0, g); else for (const p of tower) piece(p, own ? 272 : X0, g);
    if (!live && !own && ['aim', 'watch', 'think'].includes(mode)) {
      const d = (aim && aim.drone) || pickD, q = dp || { x: SLING.x, y: SLING.y };
      if (aim && aim.mine && aim.pow > .2) dots(0, aim.ang, aim.pow, wind, pickP === 'eye' ? 6 : R.storm ? .35 : .95, g);
      sprite(aim ? aim.drone === d && mode === 'aim' ? pickD : d : d, q.x, g - q.y, aim ? aim.ang * .5 : 0, .3);
    }
    if (!own && mode !== 'done') slingArt(g, true, dp);
    for (const p of shots) {
      const sh = sim ? sim.shot : play && play.shot; if (!sh) break; const y = g - p.y;
      if (p.f & 2) { const t = (clock * 2) % 1; for (const u of [t, (t + .5) % 1]) { ctx.strokeStyle = `rgba(216,53,42,${.7 * u})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(p.x, y, 190 * (1 - u) + 12, 0, 7); ctx.stroke(); } }
      if (p.f & 1 || p.k === 'missile') bits.length < 240 && bits.push({ x: p.x, y: p.y, vx: 0, vy: 0, g: 0, r: 5, grow: 10, c: p.k === 'missile' ? '#fff' : '#ffb347', t: 0, l: .35, o: .6 });
      if (p.k === 'missile') { ctx.save(); ctx.translate(p.x, y); ctx.rotate(-p.a); const m = ART.pics.missile; if (m) ctx.drawImage(m.c, -16, -9, 34, 17.5); ctx.restore(); }
      else if (p.k === 'ball') sprite('ball', p.x, y, p.a, .42);
      else sprite(sh.drone, p.x, y, p.a, p.k === 'mini' ? .17 : .28);
    }
    for (const f of flash) { const u = (f.t += dt) / .32; if (u < 1) { ctx.globalAlpha = 1 - u; for (const [c, k] of [['#d8352a', 1], ['#ff9a2e', .74], ['#fff0b0', .44]]) { ctx.fillStyle = c; ctx.beginPath(); for (let i = 0; i < 22; i++) { const r = f.R * k * (.55 + u * .6) * (i % 2 ? .66 : 1), a = i * Math.PI / 11; ctx.lineTo(f.x + Math.cos(a) * r, g - f.y + Math.sin(a) * r); } ctx.fill(); } ctx.globalAlpha = 1; } } flash = flash.filter(f => f.t < .32);
    for (const b of bits) { b.t += dt; if (b.t < 0) continue; b.vy -= (b.g || 0) * dt; b.x += b.vx * dt; b.y = Math.max(2, b.y + b.vy * dt); b.r = Math.max(.5, b.r + (b.grow || 0) * dt); ctx.globalAlpha = Math.max(0, b.o * (1 - b.t / b.l)); ctx.fillStyle = b.c;
      if (b.sq) { ctx.save(); ctx.translate(b.x, g - b.y); ctx.rotate(b.a += b.va * dt); ctx.fillRect(-b.r, -b.sq / 2, b.r * 2, b.sq); ctx.restore(); } else { ctx.beginPath(); ctx.arc(b.x, g - b.y, b.r, 0, 7); ctx.fill(); } }
    ctx.globalAlpha = 1; bits = bits.filter(b => b.t < b.l);
  } else if (screen === 'title' || screen === 'lobby' || screen === 'help') {
    const t = Math.sin(clock * 1.6) * 7; ctx.save(); if (screen !== 'title') ctx.globalAlpha = .5;
    for (const p of [{ k: 'post', x: 620, y: 30 }, { k: 'post', x: 704, y: 30 }, { k: 'steel', x: 662, y: 66 }, { k: 'tnt', x: 662, y: 17 }, { k: 'man', m: 0, x: 680, y: 95 }, { k: 'man', m: 2, x: 646, y: 95 }, { k: 'crate', x: 745, y: 17 }, { k: 'man', m: 1, x: 745, y: 57 }]) piece(p, 0, 330);
    sprite('buzzer', 560, 142 + t, -.22 + Math.sin(clock * 1.1) * .05, .95); ctx.restore();
  }
  ctx.restore();
  if (R.storm && G && (screen === 'battle' || building)) { ctx.fillStyle = '#e0b46a40'; ctx.fillRect(0, 0, W, H); if (screen === 'battle') { ctx.strokeStyle = '#fff1cf55'; ctx.lineWidth = 2; ctx.beginPath(); for (let i = 0; i < 26; i++) { const x = ((i * 137 + clock * (260 + i * 9)) % (W + 160)) - 80, y = (i * 61) % H; ctx.moveTo(x, y); ctx.lineTo(x + 46, y + 3); } ctx.stroke(); } }
}
if (LOCAL) window.__ad = { get G() { return G; }, get mode() { return mode; }, get screen() { return screen; }, get me() { return me; }, L, launch, get sim() { return sim; }, get draft() { return draft; }, set draft(d) { draft = d; trayDraw(); }, get tower() { return tower; }, get left() { return dronesLeft(me); }, get cam() { return cam; } };
resize(); title(); requestAnimationFrame(frame);
})();
