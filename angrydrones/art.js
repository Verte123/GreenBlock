/* Angry Drones: all the pictures, drawn as SVG and turned into images once at start-up. */
(function () {
'use strict';
const grad = (i, a, b) => `<linearGradient id="${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
const HULL = { buzzer: ['#2cc4c9', '#12959f', '#0b6672', '#9df0ea'], zoomer: ['#ffc83a', '#ee9a17', '#b0610c', '#fff0b0'], stinger: ['#f0634a', '#cf3527', '#8c1d1c', '#ffc0ac'], swarm: ['#a474e0', '#7646bb', '#4c2a86', '#dcc6ff'], magneto: ['#b3c4cd', '#7f96a3', '#506673', '#eef6fa'], bomber: ['#8cc956', '#559a35', '#2f6623', '#daf5b4'] };
const MISS = '<path d="M-20 0 L14 0 C22 1 28 4 32 8 C28 12 22 15 14 16 L-20 16Z" fill="#fff1cf"/><path d="M14 0 C22 1 28 4 32 8 C28 12 22 15 14 16Z" fill="#d8352a"/><path d="M-20 9 L30 9 C27 13 21 15 14 16 L-20 16Z" fill="#000" opacity=".18"/><path d="M-20 0 L-30 -7 L-26 8 L-30 23 L-20 16Z" fill="#20323c"/>';
const EXTRA = {
  stinger: `<g transform="translate(-54 46)">${MISS}</g><g transform="translate(48 46)">${MISS}</g>`,
  magneto: '<path d="M-26 40 L-26 62 C-26 92 26 92 26 62 L26 40 L10 40 L10 62 C10 72 -10 72 -10 62 L-10 40Z" fill="#d8352a"/><path d="M-26 40 h16 v12 h-16Z M10 40 h16 v12 h-16Z" fill="#fff"/>',
  bomber: '<circle cx="0" cy="66" r="24" fill="#20323c"/><path d="M-16 50 C-8 44 4 44 10 48" stroke="#8ea4b0" stroke-width="5" fill="none" stroke-linecap="round"/>',
  zoomer: '<path d="M-60 14 L-88 4 L-80 18 L-92 30 L-56 28Z" fill="#20323c"/>',
};
function droneArt(c) {
  const [a, b, d, h] = HULL[c];
  return `${EXTRA[c] || ''}<path d="M-40 -8 L-92 -30 M40 -8 L92 -30 M-34 -18 L-58 -44 M34 -18 L58 -44" stroke="#20323c" stroke-width="10" stroke-linecap="round"/>
<ellipse cx="-58" cy="-56" rx="36" ry="5" fill="#fff" opacity=".6"/><ellipse cx="58" cy="-56" rx="36" ry="5" fill="#fff" opacity=".6"/>
<rect x="-64" y="-56" width="12" height="15" rx="3" fill="#20323c"/><rect x="52" y="-56" width="12" height="15" rx="3" fill="#20323c"/>
<path d="M-30 30 L-44 58 L-62 58 M30 30 L44 58 L62 58" stroke="#20323c" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
<path d="M-60 -4 C-60 -34 -34 -38 0 -38 C34 -38 60 -34 60 -4 C60 26 34 42 0 42 C-34 42 -60 26 -60 -4Z" fill="${b}"/>
<path d="M-60 -4 C-60 -34 -34 -38 0 -38 C34 -38 60 -34 60 -4 C40 -14 -40 -14 -60 -4Z" fill="${a}"/>
<path d="M-57 12 C-40 28 -14 30 8 28 C32 26 50 14 60 -4 C60 26 34 42 0 42 C-30 42 -52 30 -57 12Z" fill="${d}"/>
<path d="M-44 -26 C-28 -34 0 -35 22 -33" stroke="${h}" stroke-width="5" stroke-linecap="round" fill="none"/>
<path d="M-48 -14 C-20 -22 20 -22 48 -14 L43 14 C20 22 -20 22 -43 14Z" fill="#14222a"/>
<path d="M-38 -11 L-7 1 L-11 10 L-34 7Z M38 -11 L7 1 L11 10 L34 7Z" fill="#ffd23f"/>
<circle cx="0" cy="33" r="8" fill="#14222a"/><circle cx="-2" cy="31" r="3" fill="#ff6b4a"/>
<rect x="-104" y="-44" width="13" height="18" rx="3" fill="#20323c"/><rect x="91" y="-44" width="13" height="18" rx="3" fill="#20323c"/>
<ellipse cx="-98" cy="-46" rx="46" ry="7" fill="#fff" opacity=".8"/><ellipse cx="98" cy="-46" rx="46" ry="7" fill="#fff" opacity=".8"/>`;
}
const ROBES = [['#7a2348', '#561633', 0], ['#1d5f8a', '#123f5f', 1], ['#2f7a4a', '#1d5231', 2], ['#a85a17', '#743a0c', 0], ['#5a3f94', '#3c2868', 1]];
function manArt(n, dead) {
  let [robe, dk, hat] = ROBES[n % 5]; let skin = '#d99a6c', belt = '#f3c24b';
  if (dead) { robe = '#6d6669'; dk = '#4d484b'; skin = '#a89c94'; belt = '#8d877c'; }
  const H = ['<path d="M-15 -47 C-17 -64 17 -64 15 -47 C6 -51 -6 -51 -15 -47Z" fill="#fff4dc"/><path d="M4 -59 C16 -58 17 -52 15 -47 L6 -49.5Z" fill="#dccba6"/><path d="M0 -56 C-3 -68 3 -74 8 -78 C9 -70 6 -62 3 -56Z" fill="#17939c"/><circle cx="1" cy="-55" r="3.5" fill="#d8352a"/>',
    '<path d="M-12 -48 L-9 -70 L9 -70 L12 -48Z" fill="#c8322b"/><path d="M4 -70 L9 -70 L12 -48 L5 -48Z" fill="#8f1f1f"/><path d="M0 -70 C10 -76 15 -66 14 -58" stroke="#20222a" stroke-width="3" fill="none"/>',
    '<path d="M-13 -48 L-13 -60 C-10 -78 12 -84 18 -66 L20 -52 L13 -48Z" fill="#fff4dc"/><path d="M8 -74 C16 -74 18 -66 20 -52 L13 -48 L8 -48Z" fill="#dccba6"/><rect x="-14" y="-53" width="28" height="6" fill="#e2a62b"/>'][hat];
  const eyes = dead ? '<path d="M-8 -43 h6 M2 -43 h6" stroke="#2c1a16" stroke-width="2"/>' : '<circle cx="-5" cy="-43" r="2" fill="#2c1a16"/><circle cx="5" cy="-43" r="2" fill="#2c1a16"/>';
  return `<path d="M-15 0 L-17 -26 C-17 -36 17 -36 17 -26 L15 0Z" fill="${robe}"/><path d="M4 -33 C17 -34 17 -30 17 -26 L15 0 L5 0Z" fill="${dk}"/><rect x="-16" y="-14" width="32" height="6" fill="${belt}"/><circle cx="0" cy="-40" r="13" fill="${skin}"/><path d="M-13 -36 C-8 -41 -3 -38 0 -36 C3 -38 8 -41 13 -36 C9 -29 3 -30 0 -33 C-3 -30 -9 -29 -13 -36Z" fill="#2c1a16"/>${eyes}<g ${dead ? 'opacity=".75"' : ''}>${H}</g>`;
}
const wood = (w, h) => `<rect width="${w}" height="${h}" rx="1" fill="#c08045"/>` + (w > h ? `<rect y="${h * .62}" width="${w}" height="${h * .38}" fill="#8d5427"/><path d="M8 4 H${w * .4} M${w * .55} 5 H${w - 8}" stroke="#a4682f" stroke-width="1.2"/>` : `<rect x="${w * .62}" width="${w * .38}" height="${h}" fill="#8d5427"/><path d="M4 8 V${h * .4} M5 ${h * .55} V${h - 8}" stroke="#a4682f" stroke-width="1.2"/>`);
const metal = (w, h) => `<rect width="${w}" height="${h}" rx="2" fill="#a5b8c3"/>` + (w > h ? `<rect y="${h * .55}" width="${w}" height="${h * .45}" fill="#647985"/>` : `<rect x="${w * .6}" width="${w * .4}" height="${h}" fill="#647985"/>`) + `<circle cx="5" cy="5" r="1.8" fill="#3e505a"/><circle cx="${w - 5}" cy="${h - 5}" r="1.8" fill="#26343c"/>`;
const crate = '<rect width="34" height="34" fill="#c08045"/><path d="M0 0 L34 34 M34 0 L0 34" stroke="#7a4620" stroke-width="4"/><rect x="2" y="2" width="30" height="30" fill="none" stroke="#7a4620" stroke-width="4"/>';
const tnt = '<rect width="34" height="34" rx="3" fill="#d8352a"/><rect x="25" width="9" height="34" rx="2" fill="#9f1f1d"/><rect y="10" width="34" height="14" fill="#fff1cf"/><path d="M4 13 h8 M8 13 v8 M14 21 v-8 l6 8 v-8 M22 13 h8 M26 13 v8" stroke="#4a1a16" stroke-width="2.4" fill="none"/>';
const bag = '<path d="M2 4 C10 -1 30 -1 38 4 C41 8 41 13 38 16 C28 19 12 19 2 16 C-1 13 -1 8 2 4Z" fill="#e3c188"/><path d="M0 11 C12 16 30 16 40 9 C41 12 40 14 38 16 C28 19 12 19 2 16 C0 14 0 13 0 11Z" fill="#b38d55"/>';
const jar = '<g transform="translate(13 34) scale(.86 .94)"><path d="M-7 -36 L7 -36 L6 -29 C20 -22 18 -6 8 0 L-8 0 C-18 -6 -20 -22 -6 -29Z" fill="#c9562f"/><path d="M3 -36 L7 -36 L6 -29 C20 -22 18 -6 8 0 L2 0 C10 -10 10 -22 2 -29Z" fill="#8f3519"/><path d="M-15 -18 C-6 -14 6 -14 15 -18" stroke="#ffd98a" stroke-width="3" fill="none"/></g>';

/* ---------- places ---------- */
const mesa = (c, d, y) => `<path d="M0 ${y + 48} L0 ${y} C30 ${y - 8} 40 ${y - 38} 78 ${y - 42} L150 ${y - 44} C172 ${y - 36} 176 ${y - 8} 204 ${y - 2} L262 ${y} C280 ${y - 24} 300 ${y - 30} 330 ${y - 30} L402 ${y - 26} C420 ${y - 14} 424 ${y + 12} 452 ${y + 18} L560 ${y + 22} C590 ${y - 4} 604 ${y - 18} 640 ${y - 20} L722 ${y - 24} C746 ${y - 18} 752 ${y + 6} 776 ${y + 12} L844 ${y + 8} L844 ${y + 90} L0 ${y + 90}Z" fill="${c}"/><path d="M150 ${y - 44} C172 ${y - 36} 176 ${y - 8} 204 ${y - 2} L212 ${y + 70} L168 ${y + 70}Z M402 ${y - 26} C420 ${y - 14} 424 ${y + 12} 452 ${y + 18} L456 ${y + 70} L410 ${y + 70}Z M722 ${y - 24} C746 ${y - 18} 752 ${y + 6} 776 ${y + 12} L782 ${y + 70} L734 ${y + 70}Z" fill="${d}"/>`;
const balloon = (x, y, s, a, b) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-24 30 L-6 58 M24 30 L6 58" stroke="#5a3340" stroke-width="2"/><path d="M0 -44 C34 -44 44 -12 32 14 C26 26 16 32 10 40 L-10 40 C-16 32 -26 26 -32 14 C-44 -12 -34 -44 0 -44Z" fill="${a}"/><path d="M0 -44 C14 -40 16 -10 10 14 L4 40 L-4 40 L-10 14 C-16 -10 -14 -40 0 -44Z" fill="${b}"/><path d="M14 -40 C44 -28 42 0 32 14 C26 26 16 32 10 40 L5 40 C22 20 28 -10 14 -40Z" fill="#000" opacity=".15"/><rect x="-8" y="56" width="16" height="12" rx="2" fill="#8d5427"/></g>`;
const chimney = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-34 0 C-24 -40 -16 -84 -10 -112 L10 -112 C16 -84 24 -40 34 0Z" fill="#d99a82"/><path d="M2 -112 L10 -112 C16 -84 24 -40 34 0 L8 0 C10 -40 6 -84 2 -112Z" fill="#b5735f"/><path d="M-20 -108 C-18 -122 -8 -142 2 -144 C10 -138 20 -120 22 -108Z" fill="#7d4a44"/><path d="M-8 -34 C-8 -46 6 -46 6 -34 L6 -22 L-8 -22Z" fill="#7d4a44"/></g>`;
const GROUND = { wadi: ['#e88a3a', '#a8452c'], capp: ['#e3a67f', '#b06a4b'], petra: ['#e29a70', '#a34a38'], giza: ['#f2cd82', '#cf9a4c'], bos: ['#8a7a9c', '#594b70'] };
const SKYTOP = { wadi: '#e4573d', capp: '#7fb7dd', petra: '#ffd9a0', giza: '#3f9fd8', bos: '#101f55' };
const g = 330;
const soil = n => n === 'bos' ? `<rect y="${g - 8}" width="844" height="70" fill="${GROUND.bos[0]}"/><rect y="${g}" width="844" height="60" fill="${GROUND.bos[1]}"/>`
  : `<path d="M0 ${g - 18} C200 ${g - 44} 420 ${g - 2} 844 ${g - 34} L844 390 L0 390Z" fill="${GROUND[n][0]}"/><rect y="${g}" width="844" height="60" fill="${GROUND[n][1]}"/>`;
function scene(n) {
  let sky, a;
  if (n === 'wadi') { sky = ['#e4573d', '#ffc65c']; a = '<circle cx="450" cy="190" r="96" fill="#ffe08a"/>' + mesa('#d9603f', '#b8462f', 232); }
  if (n === 'capp') { sky = ['#7fb7dd', '#ffd9c2']; a = '<circle cx="330" cy="196" r="54" fill="#fff3d6"/>' + balloon(470, 96, .8, '#e4573d', '#ffd23f') + balloon(740, 120, .95, '#12959f', '#fff4dc') + balloon(242, 120, .55, '#8a4fae', '#ffc0ac') + '<path d="M0 320 L0 250 C120 220 220 260 330 240 C460 218 600 260 844 228 L844 340 L0 340Z" fill="#e9b9a6"/>' + [[46, 1.05], [106, .75], [390, .8], [448, 1.1], [815, 1.15]].map(([x, s]) => chimney(x, g - 10, s)).join(''); }
  if (n === 'petra') { sky = ['#ffd9a0', '#f7a878']; const cols = [276, 312, 376, 412].map(x => `<rect x="${x}" y="176" width="16" height="${g - 176}" fill="#f0a27c"/><rect x="${x + 10}" y="176" width="6" height="${g - 176}" fill="#b4573f"/>`).join('');
    a = `<path d="M230 0 L500 0 L500 340 L230 340Z" fill="#e58a66"/><path d="M270 168 L352 128 L434 168Z" fill="#f7b48e"/><path d="M352 128 L434 168 L370 168Z" fill="#c96c4e"/><rect x="266" y="166" width="172" height="12" fill="#f7b48e"/><rect x="332" y="60" width="40" height="66" fill="#f0a27c"/><rect x="358" y="60" width="14" height="66" fill="#b4573f"/><path d="M326 60 L352 34 L378 60Z" fill="#f7b48e"/><path d="M336 ${g} L336 212 C336 200 368 200 368 212 L368 ${g}Z" fill="#5d2430"/>${cols}<path d="M0 0 L192 0 C230 60 180 110 218 170 C242 220 198 270 226 340 L0 340Z" fill="#b84d3c"/><path d="M192 0 C230 60 180 110 218 170 C242 220 198 270 226 340 L156 340 C144 260 180 220 154 160 C126 110 170 60 142 0Z" fill="#8c3230"/><path d="M844 0 L532 0 C500 70 546 120 514 180 C488 230 530 280 506 340 L844 340Z" fill="#cf6a4e"/><path d="M532 0 C500 70 546 120 514 180 C488 230 530 280 506 340 L546 340 C570 280 530 230 556 180 C586 120 544 70 572 0Z" fill="#e88a68"/>`; }
  if (n === 'giza') { sky = ['#3f9fd8', '#cdeef2']; a = '<circle cx="118" cy="92" r="30" fill="#fff6c9"/><path d="M260 316 L410 134 L570 316Z" fill="#f0c874"/><path d="M410 134 L570 316 L450 316Z" fill="#c9974a"/><path d="M70 316 L176 192 L286 316Z" fill="#f3d088"/><path d="M176 192 L286 316 L204 316Z" fill="#d3a456"/><path d="M600 316 L676 228 L758 316Z" fill="#f3d088"/><path d="M676 228 L758 316 L696 316Z" fill="#d3a456"/><rect y="305" width="844" height="40" fill="#f2cd82"/>'; }
  if (n === 'bos') { sky = ['#101f55', '#5f6fc0']; let s = 7; const r = (a, b) => a + (s = (s * 16807) % 2147483647) % (b - a); let st = '', hs = '', x = 0;
    for (let i = 0; i < 40; i++) st += `<circle cx="${r(10, 834)}" cy="${r(20, 160)}" r="${1 + r(0, 10) / 10}" fill="#fff" opacity=".8"/>`;
    while (x < 844) { const w = r(26, 52), h = r(20, 54); hs += `<path d="M${x} 246 L${x} ${246 - h} L${x + w / 2} ${234 - h} L${x + w} ${246 - h} L${x + w} 246Z" fill="${['#2b3f7d', '#253670', '#32488a'][r(0, 3)]}"/>`; for (let k = 0; k < r(1, 3); k++) hs += `<rect x="${x + 7 + k * 13}" y="${256 - h}" width="6" height="8" fill="#ffcf6b"/>`; x += w; }
    a = `${st}<path d="M250 66 A34 34 0 1 0 284 112 A30 30 0 1 1 250 66Z" fill="#fff4dc"/>${hs}<path d="M392 246 L392 142 L432 142 L432 246Z" fill="#4560a8"/><path d="M416 142 L432 142 L432 246 L416 246Z" fill="#304684"/><rect x="386" y="134" width="52" height="10" fill="#5b77c2"/><path d="M390 134 L412 82 L434 134Z" fill="#22306a"/><rect x="399" y="152" width="8" height="14" rx="4" fill="#ffcf6b"/><rect x="415" y="152" width="8" height="14" rx="4" fill="#ffcf6b"/><rect y="246" width="844" height="90" fill="#1d3f86"/><path d="M30 262 h44 M96 300 h36 M236 256 h30 M300 286 h60 M480 256 h40 M560 292 h50 M770 278 h50" stroke="#ffe9b8" stroke-width="3" stroke-linecap="round" opacity=".5"/><path d="M290 272 L354 272 L344 286 L302 286Z" fill="#6d2219"/><path d="M322 270 L322 224 C340 236 346 254 348 268Z" fill="#fff4dc"/><path d="M318 270 L318 232 C306 244 300 256 298 268Z" fill="#dccba6"/>`; }
  return svg(0, 0, 844, 390, `<defs>${grad('s', ...sky)}</defs><rect width="844" height="390" fill="url(#s)"/>${a}${soil(n)}`);
}
const svg = (x, y, w, h, inner) => ({ w, h, x, y, s: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${h}" width="${w}" height="${h}">${inner}</svg>` });
const P = {
  plank: svg(0, 0, 96, 12, wood(96, 12)), plank_r: svg(0, 0, 12, 96, wood(12, 96)),
  post: svg(0, 0, 12, 60, wood(12, 60)), post_r: svg(0, 0, 60, 12, wood(60, 12)),
  steel: svg(0, 0, 96, 12, metal(96, 12)), steel_r: svg(0, 0, 12, 96, metal(12, 96)),
  crate: svg(0, 0, 34, 34, crate), tnt: svg(0, 0, 34, 34, tnt), bag: svg(0, 0, 40, 18, bag), jar: svg(0, 0, 26, 34, jar),
  missile: svg(-32, -9, 66, 34, MISS),
  ball: svg(-24, -24, 48, 48, '<circle r="23" fill="#20323c"/><path d="M-15 -12 C-8 -19 4 -19 10 -15" stroke="#8ea4b0" stroke-width="5" fill="none" stroke-linecap="round"/>'),
};
for (let i = 0; i < 5; i++) { P['man' + i] = svg(-24, -82, 48, 84, manArt(i)); P['dead' + i] = svg(-24, -82, 48, 84, manArt(i, 1)); }
for (const k in HULL) P[k] = svg(-150, -66, 300, 160, droneArt(k));
const uri = k => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent((P[k] || scene(k)).s);
const pics = {};
/* Turn each drawing into a bitmap sized for this screen. */
function load(px) {
  const want = { missile: .5, ball: .5 }; for (const k in HULL) want[k] = .42;
  return Promise.all([...Object.keys(P), ...Object.keys(GROUND)].map(k => new Promise((res, rej) => {
    const a = P[k] || scene(k), im = new Image();
    im.onload = () => { const f = GROUND[k] ? Math.min(px, 2.4) : px * (want[k] || 1), c = document.createElement('canvas'); c.width = Math.ceil(a.w * f); c.height = Math.ceil(a.h * f); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); pics[k] = { c, w: a.w, h: a.h, x: a.x, y: a.y }; res(); };
    im.onerror = () => rej(new Error('picture ' + k)); im.src = uri(k);
  })));
}
window.ART = { load, pics, uri, GROUND, SKYTOP, COL: k => HULL[k][1] };
})();
