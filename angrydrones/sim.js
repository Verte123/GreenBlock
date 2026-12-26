/* Angry Drones: rules, building and physics. No drawing in here, so it can be tested on its own.
   Lengths are in "units" (24 units = 1 metre). x runs right, y runs UP from the ground. */
(function (root) {
'use strict';
const pl = root.planck || require('./planck.min.js');
const U = 24, G = 9.81, DT = 1 / 60;
const X0 = 520;              // where the build area starts on the battlefield
const AREA_W = 300, AREA_H = 226;
const SLING = { x: 130, y: 84 };
const SHAKE = 1.6;           // sideways pull in the shake test, metres per second squared
const VMAX = 22;             // metres per second at full pull

/* w,h size - d density - f friction - hp/th: damage it can take / knock it ignores */
const PART = {
  plank: { name: 'Plank',   w: 96, h: 12, d: .6,  f: .65, hp: 13, th: 5, wood: 1, spin: 1 },
  post:  { name: 'Post',    w: 12, h: 60, d: .6,  f: .65, hp: 13, th: 5, wood: 1, spin: 1 },
  crate: { name: 'Crate',   w: 34, h: 34, d: .5,  f: .65, hp: 13, th: 5, wood: 1 },
  steel: { name: 'Steel',   w: 96, h: 12, d: 1.6, f: .5,  hp: 1e9, th: 1e9, spin: 1 },
  bag:   { name: 'Sandbag', w: 40, h: 18, d: 1.7, f: .9,  hp: 1e9, th: 1e9 },
  tnt:   { name: 'TNT',     w: 34, h: 34, d: 1.1, f: .65, hp: 5,  th: 5, must: 1 },
  jar:   { name: 'Oil jar', w: 26, h: 34, d: .9,  f: .6,  hp: 2,  th: 3.5, must: 1 },
  man:   { name: 'Men',     w: 20, h: 46, d: 1,   f: .7,  hp: 8,  th: 3.4, must: 1 },
};
const BOOM = {
  tnt:     { R: 100, push: 13, dmg: 25 },
  jar:     { R: 58,  push: 4,  dmg: 11, fire: 1 },
  missile: { R: 50,  push: 7,  dmg: 14 },
  warhead: { R: 62,  push: 9,  dmg: 18 },
};
const DRONE = {
  buzzer:  { name: 'Buzzer',  tap: '',                    taps: 0 },
  zoomer:  { name: 'Zoomer',  tap: 'Tap for speed',       taps: 1 },
  stinger: { name: 'Stinger', tap: 'Tap to fire',         taps: 2 },
  swarm:   { name: 'Swarm',   tap: 'Tap to split',        taps: 1 },
  magneto: { name: 'Magneto', tap: 'Tap for the magnet',  taps: 1 },
  bomber:  { name: 'Bomber',  tap: 'Tap to drop the ball', taps: 1 },
};
const POWER = {
  eye:     { name: 'Long aim', about: 'Shows the whole flight path' },
  heavy:   { name: 'Heavy nose', about: 'Your drone hits twice as hard' },
  warhead: { name: 'Warhead', about: 'Your drone explodes on impact' },
};
const ROUNDS = [
  { scene: 'wadi', name: 'Wadi Rum', where: 'Jordan, sunset',
    parts: { plank: 6, post: 8, crate: 4, steel: 2, bag: 4, tnt: 1, jar: 1, man: 5 },
    drones: ['buzzer', 'buzzer', 'buzzer', 'buzzer', 'buzzer'], power: [],
    fact: 'Wadi Rum became a World Heritage Site in 2011. In the Arab Revolt, Arab forces attacked the Ottoman Hejaz Railway here to cut its supply lines.',
    tip: 'With no air resistance, 45° sends a drone the furthest. Go lower and faster to punch straight in.' },
  { scene: 'capp', name: 'Cappadocia', where: 'Türkiye, dawn', wind: 2.4,
    parts: { plank: 6, post: 8, crate: 4, steel: 3, bag: 4, tnt: 1, jar: 2, man: 5 },
    drones: ['buzzer', 'buzzer', 'buzzer', 'zoomer', 'zoomer'], power: ['eye'],
    fact: 'The “fairy chimneys” are tuff, a soft rock made of volcanic ash, shaped by erosion. People hollowed out homes and whole towns inside it.',
    tip: 'Wind pushes a drone for its entire flight, so high, slow shots drift the most.' },
  { scene: 'petra', name: 'Petra', where: 'Jordan, midday',
    parts: { plank: 6, post: 8, crate: 4, steel: 4, bag: 4, tnt: 2, jar: 2, man: 5 },
    drones: ['buzzer', 'buzzer', 'zoomer', 'stinger', 'swarm'], power: ['heavy'],
    fact: 'The Nabataeans carved the Treasury straight into the sandstone cliff. It stands about 39.5 metres high. Rome took over the city in AD 106.',
    tip: 'Blast fades with distance. Steel and sandbags in the way soak most of it up.' },
  { scene: 'giza', name: 'Giza', where: 'Egypt, afternoon', storm: 1,
    parts: { plank: 6, post: 8, crate: 4, steel: 5, bag: 6, tnt: 2, jar: 2, man: 5 },
    drones: ['buzzer', 'zoomer', 'stinger', 'swarm', 'magneto'], power: ['warhead'],
    fact: 'The Great Pyramid was built around 2600 BC. It was 146.6 metres high when new and is 138.5 metres today.',
    tip: 'The sandstorm hides most of your aiming line. Remember the angle and speed of your last shot.' },
  { scene: 'bos', name: 'The Bosphorus', where: 'Istanbul, night', wind: 1.8,
    parts: { plank: 8, post: 10, crate: 5, steel: 5, bag: 6, tnt: 2, jar: 3, man: 5 },
    drones: ['zoomer', 'stinger', 'swarm', 'magneto', 'bomber'], power: ['eye', 'warhead'],
    fact: 'The Genoese built the Galata Tower in 1348. The Ottomans took Constantinople on 29 May 1453 and later used the tower as a fire lookout.',
    tip: 'A dropped ball keeps some of the drone’s forward speed, so let go before you are overhead.' },
];

/* ---------- building ---------- */
const dims = p => { const k = PART[p.k]; return p.r ? { w: k.h, h: k.w } : { w: k.w, h: k.h }; };
const box = p => { const d = dims(p); return { l: p.x - d.w / 2, r: p.x + d.w / 2, b: p.y - d.h / 2, t: p.y + d.h / 2 }; };
const overX = (a, b) => a.l < b.r - .5 && b.l < a.r - .5;
function rest(p, others) {                 // highest thing under p, at or below its feet
  const a = box(p); let top = 0;
  for (const q of others) { const b = box(q); if (overX(a, b) && b.t <= a.b + 3) top = Math.max(top, b.t); }
  return top;
}
function settle(parts) {                   // let everything drop until it stands on something
  const done = [];
  for (const p of [...parts].sort((a, b) => box(a).b - box(b).b)) { p.y = rest(p, done) + dims(p).h / 2; done.push(p); }
  return parts;
}
function fit(p, others) {                  // nearest legal place for p, or null if too tall
  const d = dims(p), q = { ...p };
  q.x = Math.round(Math.min(AREA_W - d.w / 2, Math.max(d.w / 2, p.x)) / 2) * 2;
  q.y = Math.max(d.h / 2, p.y);
  for (let n = 0; n < 60; n++) {
    const a = box(q);
    const hit = others.find(o => { const b = box(o); return overX(a, b) && a.b < b.t - .5 && b.b < a.t - .5; });
    if (!hit) break;
    q.y = box(hit).t + d.h / 2;
  }
  q.y = rest(q, others) + d.h / 2;
  return box(q).t > AREA_H ? null : q;
}
const left = (round, parts) => { const c = { ...ROUNDS[round].parts }; for (const p of parts) c[p.k]--; return c; };
const mustLeft = (round, parts) => { const c = left(round, parts), o = {}; for (const k in c) if (PART[k].must && c[k] > 0) o[k] = c[k]; return o; };

/* Ready-made towers: used by Quick build and by the computer player. */
const PLANS = [
  // two storeys behind a sandbag wall
  [['post',60],['post',150],['post',240],['plank',105,90],['plank',195,90],['man',105],['man',195],
   ['bag',24],['bag',24,40],['bag',24,60],['bag',24,80],
   ['post',64,150],['post',146,150],['man',90,150],['man',120,150],['plank',105,200],['man',195,150],['crate',228,150],['tnt',282],['jar',262]],
  // long low bunker with a steel lid
  [['post',50],['post',134],['post',166],['post',250],['steel',92,90],['steel',208,90],['man',76],['man',106],['man',194],['man',222],
   ['crate',150,90],['crate',150,130],['man',208,150],['bag',20],['bag',20,30],['bag',92,120],['bag',92,140],['jar',282],['tnt',282,60]],
  // tall keep in the middle
  [['post',104],['post',188],['plank',146,90],['man',132],['man',160],['post',108,150],['post',184,150],['plank',146,200],['man',132,150],['man',160,150],
   ['crate',68],['crate',68,60],['crate',224],['crate',224,60],['man',224,120],['bag',30],['bag',30,30],['bag',68,100],['tnt',280],['jar',258]],
];
function quickBuild(round, rnd = Math.random) {
  for (let tries = 0; tries < 12; tries++) {
    const plan = PLANS[Math.floor(rnd() * PLANS.length)], parts = [], jog = Math.round(rnd() * 8 - 4);
    const bank = { ...ROUNDS[round].parts }; let id = 1, m = 0;
    const add = (k, x, y = 30) => {
      if (!bank[k]) return false;
      const p = fit({ i: id, k, x: x + jog, y: y + dims({ k }).h / 2 }, parts);
      if (!p) return false;
      if (k === 'man') p.m = m++;
      bank[k]--; id++; parts.push(p); return true;
    };
    for (const [k, x, y] of plan) add(k, x, y || 0);
    const spare = [16, 284, 262, 36, 240, 60, 200, 100, 150];
    for (const k of ['tnt', 'jar', 'man']) for (const x of spare) { if (!bank[k]) break; add(k, x, 0); }
    if (Object.keys(mustLeft(round, parts)).length) continue;
    const t = new Sim(parts, null); while (!t.done) t.step();
    if (t.stood) return parts;
  }
  return null;
}

/* ---------- physics ---------- */
const V = (x, y) => new pl.Vec2(x / U, y / U);
const KIND_R = { drone: 13, mini: 8, missile: 6, ball: 10 };

class Sim {
  /* parts: a tower. shot: {drone, ang (radians), pow 0..1, power, wind} or null for the shake test */
  constructor(parts, shot) {
    this.t = 0; this.n = 0; this.done = false; this.events = []; this.quiet = 0; this.shot = shot;
    const ox = shot ? X0 : 0; this.ox = ox;
    const w = this.world = new pl.World({ gravity: new pl.Vec2(0, -G), allowSleep: true });
    const gnd = this.ground = w.createBody();
    gnd.createFixture({ shape: new pl.Box(100, 5, new pl.Vec2(20, -5), 0), friction: .8 });
    this.bodies = new Map(); this.proj = []; this.todo = []; this.dead = [];
    for (const p of parts) {
      const k = PART[p.k], d = dims(p);
      const b = w.createBody({ type: 'dynamic', position: V(p.x + ox, p.y), angle: p.a || 0, awake: !shot, angularDamping: .4 });
      b.createFixture({ shape: new pl.Box(d.w / 2 / U, d.h / 2 / U), density: k.d, friction: k.f, restitution: 0 });
      b.o = { i: p.i, k: p.k, r: p.r || 0, m: p.m, hp: p.hp ?? k.hp, d: p.d || 0, sx: p.x + ox, sy: p.y, sa: p.a || 0 };
      this.bodies.set(p.i, b);
    }
    w.on('begin-contact', c => this.touch(c));
    w.on('post-solve', (c, imp) => this.knock(c, imp));
    if (shot) {
      const v = VMAX * shot.pow, a = shot.ang;
      this.taps = DRONE[shot.drone].taps; this.hit = false; this.pid = 0;
      this.stats = { v, deg: a * 180 / Math.PI, top: SLING.y / U, dist: 0, hitv: 0 };
      this.lead = this.fire('drone', SLING.x, SLING.y, v * Math.cos(a), v * Math.sin(a), shot.power === 'heavy' ? 2.9 : 1.35);
    }
  }
  fire(kind, x, y, vx, vy, dens, grav = 1) {
    const b = this.world.createBody({ type: 'dynamic', position: V(x, y), bullet: true, linearVelocity: new pl.Vec2(vx, vy), gravityScale: grav, angularDamping: 1.5 });
    b.createFixture({ shape: new pl.Circle(KIND_R[kind] / U), density: dens, friction: .5, restitution: .15, filterGroupIndex: -1 });
    b.p = { id: ++this.pid, kind, hit: 0, born: this.t, age: 0 };
    this.proj.push(b); return b;
  }
  ev(e, x, y, more) { this.events.push({ e, x: Math.round(x), y: Math.round(y), ...more }); }
  touch(c) {
    if (!this.shot) return;
    const A = c.getFixtureA().getBody(), B = c.getFixtureB().getBody();
    for (const b of [A, B]) if (b.p && !b.p.hit) {
      b.p.hit = this.t || DT; const q = b.getPosition(), v = b.getLinearVelocity().length();
      if (b === this.lead) { this.hit = true; this.stats.hitv = v; this.stats.dist = q.x - SLING.x / U; }
      if (b.p.kind === 'missile') this.todo.push({ x: q.x * U, y: q.y * U, type: 'missile', kill: b });
      else if (this.shot.power === 'warhead' && b === this.lead) this.todo.push({ x: q.x * U, y: q.y * U, type: 'warhead', kill: b });
      else this.ev('hit', q.x * U, q.y * U, { s: Math.round(v) });
    }
  }
  knock(c, imp) {
    let j = 0; for (const v of imp.normalImpulses) j = Math.max(j, v || 0);
    if (j < 3) return;
    for (const f of [c.getFixtureA(), c.getFixtureB()]) { const b = f.getBody(); if (b.o) this.hurt(b, j - PART[b.o.k].th); }
  }
  hurt(b, dmg) {
    const o = b.o; if (dmg <= 0 || o.d || o.gone) return;
    if (!this.shot && o.k !== 'man') return;          // the shake test only checks that it stands
    o.hp -= dmg; if (o.hp > 0) return;
    const p = b.getPosition();
    if (o.k === 'man') { o.d = 1; this.fell = true; this.ev('die', p.x * U, p.y * U, { m: o.m }); return; }
    o.gone = 1; this.dead.push(b);
    if (BOOM[o.k]) this.todo.push({ x: p.x * U, y: p.y * U, type: o.k });
    else this.ev('break', p.x * U, p.y * U, { k: o.k, a: +b.getAngle().toFixed(2), r: o.r });
  }
  blast({ x, y, type, kill }) {
    const B = BOOM[type], c = V(x, y);
    if (kill) this.drop(kill);
    this.ev('boom', x, y, { R: B.R, f: B.fire || 0 });
    for (const b of [...this.bodies.values()]) {
      if (b.o.gone) continue;
      const q = b.getPosition(), dx = q.x - c.x, dy = q.y - c.y, dm = dims(b.o);
      const far = Math.max(0, Math.hypot(dx, dy) * U - Math.min(dm.w, dm.h) / 2);
      if (far >= B.R) continue;
      let cover = 1;
      if (far > 4) this.world.rayCast(c, q, f => {
        const o = f.getBody().o; if (!o || o === b.o || o.gone) return -1;
        if (o.k === 'steel' || o.k === 'bag') { cover = .35; return 0; } return -1;
      });
      const f = (1 - far / B.R) * cover, L = Math.hypot(dx, dy) || 1, push = Math.min(B.push * f, 13 * b.getMass());
      b.applyLinearImpulse(new pl.Vec2(dx / L * push, (dy / L + .35) * push), q, true);
      this.hurt(b, B.dmg * f);
    }
  }
  drop(b) { const i = this.proj.indexOf(b); if (i >= 0) { this.proj.splice(i, 1); this.world.destroyBody(b); if (b === this.lead) this.gone = true; } }
  canTap() { return !!this.shot && !this.hit && !this.gone && this.taps > 0; }
  tap() {
    if (!this.canTap()) return false;
    this.taps--; const L = this.lead, q = L.getPosition(), v = L.getLinearVelocity(), x = q.x * U, y = q.y * U, s = v.length() || 1;
    this.ev('tap', x, y, { d: this.shot.drone });
    switch (this.shot.drone) {
      case 'zoomer': { const z = Math.min(33, s * 1.75) / s; L.setLinearVelocity(new pl.Vec2(v.x * z, v.y * z)); L.p.boost = 1; break; }
      case 'stinger': this.fire('missile', x + v.x / s * 20, y + v.y / s * 20, v.x / s * 27, v.y / s * 27, 1.5, .15); break;
      case 'swarm':
        for (const a of [-.2, 0, .2]) { const c = Math.cos(a), n = Math.sin(a); this.fire('mini', x, y + a * 60, v.x * c - v.y * n, v.x * n + v.y * c, 2.4); }
        this.drop(L); this.gone = true; this.split = true; break;
      case 'magneto': L.p.mag = this.t + 1.7; L.setGravityScale(0); L.setLinearVelocity(new pl.Vec2(v.x * .22, v.y * .1)); break;
      case 'bomber': this.fire('ball', x, y - 24, v.x * .45, Math.min(-7, v.y), 6); break;
    }
    return true;
  }
  step() {
    if (this.done) return;
    const w = this.world, s = this.shot;
    if (!s) {                                        // shake test: settle, lean right, left, right with a rattle, then rest
      const t = this.t - .5, on = t > 0 && t < 3; w.setGravity(new pl.Vec2(on ? SHAKE * (t < .8 || t > 2.2 ? 1 : -1) + .5 * Math.sin(t * 38) : 0, -G));
      if (on) for (const b of this.bodies.values()) b.setAwake(true);
    } else {
      for (const b of this.proj) if (s.wind && !b.p.hit && b.p.kind !== 'missile') b.applyForceToCenter(new pl.Vec2(s.wind * b.getMass(), 0), true);
      const L = this.lead;
      if (!this.gone && L.p.mag) {
        if (this.t < L.p.mag) {
          const c = L.getPosition();
          for (const b of this.bodies.values()) if (b.o.k === 'steel') {
            const q = b.getPosition(), dx = c.x - q.x, dy = c.y - q.y, d = Math.hypot(dx, dy) || 1, r = 210 / U;
            if (d < r) { const F = 62 * b.getMass() * (1 - d / r); b.applyForceToCenter(new pl.Vec2(dx / d * F, dy / d * F), true); }
          }
        } else if (L.p.mag > 0) { L.p.mag = 0; L.setGravityScale(1); }
      }
    }
    w.step(DT, 8, 4); this.t += DT; this.n++;
    for (let guard = 0; (this.todo.length || this.dead.length) && guard < 40; guard++) {
      for (const b of this.dead.splice(0)) { this.bodies.delete(b.o.i); this.world.destroyBody(b); }
      const b = this.todo.shift(); if (b) this.blast(b);
    }
    if (s && !this.gone) this.stats.top = Math.max(this.stats.top, this.hit ? 0 : this.lead.getPosition().y);
    for (const b of [...this.proj]) {
      const q = b.getPosition();
      if (q.x * U > 1250 || q.x * U < -350 || (b.p.hit && this.t - b.p.hit > 2.2) || this.t - b.p.born > 11) {
        if (b.p.hit) this.ev('puff', q.x * U, q.y * U); this.drop(b);
      }
    }
    for (const b of this.bodies.values()) { const q = b.getPosition(); if (q.y < -3 || Math.abs(q.x) > 90) { if (b.o.k === 'man' && !b.o.d) { b.o.hp = 0; b.o.d = 1; this.ev('die', q.x * U, 0, { m: b.o.m }); } } }
    let moving = 0;
    for (const b of this.bodies.values()) if (b.isAwake() && (b.getLinearVelocity().length() > .12 || Math.abs(b.getAngularVelocity()) > .12)) moving++;
    this.quiet = moving || this.proj.length ? 0 : this.quiet + 1;
    if (s ? (this.quiet > 24 || this.t > 16) : (this.t > 3.7 && (this.quiet > 15 || this.t > 7))) this.finish();
  }
  finish() {
    this.done = true;
    if (!this.shot) {
      let worst = 0;
      for (const b of this.bodies.values()) { const q = b.getPosition(), o = b.o;
        worst = Math.max(worst, Math.hypot(q.x * U - o.sx, q.y * U - o.sy) / 26, Math.abs(b.getAngle() - o.sa) / .4); }
      this.stood = !this.fell && worst < 1;
    }
  }
  snapshot() {
    return [...this.bodies.values()].map(b => { const q = b.getPosition(), o = b.o;
      const p = { i: o.i, k: o.k, x: +(q.x * U - this.ox).toFixed(1), y: +(q.y * U).toFixed(1), a: +b.getAngle().toFixed(3) };
      if (o.r) p.r = 1; if (o.k === 'man') p.m = o.m; if (o.d) p.d = 1; if (this.shot && o.hp < PART[o.k].hp) p.hp = +o.hp.toFixed(1); return p; });
  }
}
const alive = parts => parts.filter(p => p.k === 'man' && !p.d).length;

/* The aiming line: same sums the physics does, a step at a time. */
function path(ang, pow, wind, secs) {
  let x = SLING.x / U, y = SLING.y / U, vx = VMAX * pow * Math.cos(ang), vy = VMAX * pow * Math.sin(ang); const out = [];
  for (let n = 1; n * DT <= secs; n++) { vx += (wind || 0) * DT; vy -= G * DT; x += vx * DT; y += vy * DT; if (y < 0) break; if (n % 5 === 0) out.push({ x: x * U, y: y * U }); }
  return out;
}

/* ---------- computer player ---------- */
function aimAt(tx, ty, pow, wind, high) {   // search for the angle whose path passes closest to the target
  let best = null;
  for (let a = high ? 45 : -5; a <= (high ? 78 : 45); a += .5) {
    const r = a * Math.PI / 180, pts = path(r, pow, wind, 5); let t = 0;
    for (const p of pts) { t++; const d = Math.hypot(p.x - tx, p.y - ty); if (!best || d < best.d) best = { d, ang: r, t: t * 5 * DT }; }
  }
  return best;
}
/* One idea for a shot. skill: 0 easy, 1 normal, 2 hard */
function idea(tower, drones, power, wind, skill, rnd = Math.random) {
  const men = tower.filter(p => p.k === 'man' && !p.d), haz = tower.filter(p => p.k === 'tnt' || p.k === 'jar');
  const near = haz.filter(h => men.some(m => Math.hypot(m.x - h.x, m.y - h.y) < 90));
  const pool = near.length && rnd() < .35 ? near : men, T = pool[Math.floor(rnd() * pool.length)];
  const drone = drones[Math.floor(rnd() * drones.length)], pow = .72 + rnd() * .28;
  const a = aimAt(X0 + T.x, T.y, pow, wind, rnd() < .25), off = [.075, .035, .012][skill];
  const shot = { drone, ang: a.ang + (rnd() + rnd() - 1) * off, pow: Math.min(1, pow + (rnd() - .5) * off), wind, power: power.length && rnd() < .5 ? power[Math.floor(rnd() * power.length)] : '' };
  const f = { zoomer: .6, stinger: .55, swarm: .6, magneto: .88, bomber: .8 }[drone] || 0;
  shot.taps = f ? (drone === 'stinger' ? [a.t * f, a.t * (f + .2)] : [a.t * (f + rnd() * .1)]) : [];
  return shot;
}
function trial(tower, shot) {               // play a shot out in the computer's head
  const s = new Sim(tower, shot), taps = [...shot.taps];
  while (!s.done && s.t < 7) { if (taps.length && s.t >= taps[0]) { s.tap(); taps.shift(); } s.step(); s.events.length = 0; }
  const n = s.snapshot(); let hp = 0; for (const p of n) if (p.k === 'man' && !p.d) hp += p.hp ?? 8;
  return (alive(tower) - alive(n)) * 20 - hp * .3 + (tower.length - n.length);
}

const API = { U, G, DT, X0, AREA_W, AREA_H, SLING, VMAX, PART, DRONE, POWER, ROUNDS, dims, box, settle, fit, left, mustLeft, quickBuild, Sim, alive, path, idea, trial, KIND_R };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.AD = API;
})(typeof window !== 'undefined' ? window : globalThis);
