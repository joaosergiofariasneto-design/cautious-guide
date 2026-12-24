/* Desenhos da posição de cada foto: à esquerda onde fica o celular, à direita o que deve aparecer */
const r1 = n => Math.round(n * 10) / 10;
const dente = (x, y, w, h, extra = '') => `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" rx="${r1(Math.min(w, h) * .3)}" fill="#fff" stroke="#9fb8b5" stroke-width="1" ${extra}/>`;
const fundo = '<rect x="2" y="2" width="156" height="116" rx="14" fill="#8f2f2a"/><rect x="10" y="12" width="140" height="96" rx="34" fill="#e58d86"/>';
const cantos = '<path d="M4 22V12Q4 4 12 4H24M136 4H148Q156 4 156 12V22M156 98V108Q156 116 148 116H136M24 116H12Q4 116 4 108V98" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>';

function fileira(larguras, alturaDe) {
  let x = 80 - larguras.reduce((a, b) => a + b, 0) / 2, s = '';
  larguras.forEach((w, i) => { const [a, b] = alturaDe(i); s += dente(x + .5, 59 - a, w - 1, a) + dente(x + .5, 61, w - 1, b); x += w; });
  return s;
}
const frente = fileira([13, 14, 15, 18, 18, 15, 14, 13], i => { const d = Math.abs(i - 3.5); return [32 - d * 2.5, 27 - d * 2]; });
/* lado direito da criança: molares à esquerda da foto, dentes da frente à direita */
const lado = fileira([24, 23, 16, 15, 14, 11, 11], i => [[25, 25, 26, 27, 32, 29, 29][i], [23, 23, 23, 24, 28, 24, 24][i]]);
function arco() {
  let s = '<path d="M34 104C34 8 126 8 126 104Z" fill="#f3b5ae"/>';
  const n = 14;
  for (let i = 0; i < n; i++) {
    const t = Math.PI * (i + .5) / n, cx = 80 - 48 * Math.cos(t), cy = 100 - 76 * Math.sin(t) ** .9, d = Math.abs(i - 6.5);
    const w = d > 4.5 ? 19 : d > 2.5 ? 15 : 13, h = d > 4.5 ? 17 : d > 2.5 ? 13 : 10, a = Math.atan2(-Math.cos(t) * 48, 76 * Math.sin(t)) * 57.3;
    const g = d > 2.5 ? (cx < 80 ? -90 : 90) * Math.min(1, (d - 1) / 3.5) : a * .8;
    s += `<g transform="translate(${r1(cx)} ${r1(cy)}) rotate(${r1(g)})">${dente(-w / 2, -h / 2, w, h)}${d > 2.5 ? `<path d="M${-w / 4} 0H${w / 4}" stroke="#7d9a97" stroke-width="1.6" stroke-linecap="round"/>` : ''}</g>`;
  }
  return s;
}
const espelha = s => `<g transform="translate(160 0) scale(-1 1)">${s}</g>`, vira = s => `<g transform="translate(0 120) scale(1 -1)">${s}</g>`;
const BOCA = { frontal: frente, latd: lado, late: espelha(lado), ocs: arco(), oci: vira(arco()) };

/* rosto da criança de frente para quem fotografa: o lado direito dela fica à esquerda da tela */
const rosto = '<circle cx="23" cy="54" r="6" fill="#e8b48a"/><circle cx="77" cy="54" r="6" fill="#e8b48a"/><path d="M24 44Q24 20 50 20Q76 20 76 44V56Q76 84 50 84Q24 84 24 56Z" fill="#f2c39b"/><path d="M22 48Q18 14 50 13Q82 14 78 48Q74 34 60 31Q40 40 26 33Q24 40 22 48Z" fill="#5b3a29"/><circle cx="39" cy="48" r="3" fill="#16302f"/><circle cx="61" cy="48" r="3" fill="#16302f"/><path d="M47 57Q50 60 53 57" fill="none" stroke="#c98f62" stroke-width="2" stroke-linecap="round"/><rect x="36" y="63" width="28" height="14" rx="7" fill="#8f2f2a"/><path d="M39 66H61V69.500H39ZM39 70.500H61V74H39Z" fill="#fff"/>';
const cel = '<rect x="-9" y="-15" width="18" height="30" rx="3.5" fill="#16302f"/><rect x="-6.500" y="-11.500" width="13" height="21" rx="1" fill="#bfe6e2"/>';
const seta = d => `<path d="${d}" fill="none" stroke="#c8371e" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`;
const ONDE = {
  frontal: rosto + '<g fill="none" stroke="#c8371e" stroke-width="4" stroke-linecap="round"><path d="M30 64V57H37M63 57H70V64M70 76V83H63M37 83H30V76"/></g>',
  latd: rosto + `<g transform="translate(0 70)">${cel}</g>` + seta('M15 70H29M23 64L30 70L23 76'),
  late: rosto + `<g transform="translate(100 70)">${cel}</g>` + seta('M85 70H71M77 64L70 70L77 76'),
  ocs: rosto + `<g transform="translate(50 108) rotate(90) scale(.8)">${cel}</g>` + seta('M50 95V70M43 77L50 69L57 77'),
  oci: `<g transform="translate(0 8)">${rosto}</g><g transform="translate(50 6) rotate(90) scale(.8)">${cel}</g>` + seta('M50 18V80M43 73L50 81L57 73')
};

const svg = (vb, s, t) => `<svg viewBox="${vb}" role="img" aria-label="${t}">${s}</svg>`;
export const boca = f => svg('0 0 160 120', fundo + BOCA[f.k] + cantos, 'Como deve aparecer: ' + f.t);
export const onde = f => svg('-12 -4 124 122', ONDE[f.k], 'Onde colocar o celular: ' + f.t);
