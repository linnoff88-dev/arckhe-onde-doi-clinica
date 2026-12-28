/* Motor de desenho do onde-doi-clinica: poses -> SVG animado (SMIL, sem JavaScript na página).
 * Esqueleto e interpolação vêm do onde-doi (linnoff88-dev/onde-doi, app/motor.js, commit 18b3532). Novo aqui: corpo vestido,
 * animação contínua (cada peça se move, em vez de trocar quadros), par certo/erro e a vista "por dentro".
 * Só roda no Node, na hora de gerar. Quem usa o sistema recebe os SVG prontos. */
const L = { tronco: 90, braco: 48, antebraco: 46, coxa: 66, canela: 64 };
const rad = g => g * Math.PI / 180;
const soma = (a, b) => [a[0] + b[0], a[1] + b[1]];
const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const entre = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
const mistura = (a, b, k) => Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * k) : typeof a === 'number' ? a + (b - a) * k : a;
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function ik(r, alvo, a, b, s) {
  let d = dist(r, alvo);
  const ang = Math.atan2(alvo[1] - r[1], alvo[0] - r[0]);
  d = Math.min(Math.max(d, Math.abs(a - b) + 0.5), a + b - 0.01);
  const abre = Math.acos((a * a + d * d - b * b) / (2 * a * d));
  return [[r[0] + a * Math.cos(ang + s * abre), r[1] + a * Math.sin(ang + s * abre)], [r[0] + d * Math.cos(ang), r[1] + d * Math.sin(ang)]];
}

function esqueleto(mov, pose) {
  if (mov.vista === 'livre') return pose;
  const frente = mov.vista === 'frente';
  let q = pose.q, om;
  if (pose.om) {
    om = pose.om;
    const a = Math.atan2(om[1] - q[1], om[0] - q[0]);
    if (dist(q, om) > L.tronco + 6 || dist(q, om) < L.tronco - 6) q = [om[0] - L.tronco * Math.cos(a), om[1] - L.tronco * Math.sin(a)];
  } else om = soma(q, [L.tronco * Math.cos(rad(pose.t)), -L.tronco * Math.sin(rad(pose.t))]);
  const ux = (om[0] - q[0]) / dist(q, om), uy = (om[1] - q[1]) / dist(q, om), c = pose.c || 0;
  const j = { quadril: q, pescoco: om, meio: [(q[0] + om[0]) / 2 + uy * c, (q[1] + om[1]) / 2 - ux * c], cabeca: soma(om, pose.cab || [0, -30]) };
  for (const [n, s] of [['1', 1], ['2', -1]]) {
    const ombro = soma(frente ? soma(om, [26 * s, 4]) : om, pose['o' + n] || [0, 0]);
    const anca = frente ? soma(q, [14 * s, 0]) : q;
    j['ombro' + n] = ombro; j['anca' + n] = anca;
    const m = ik(ombro, pose['m' + n], L.braco, L.antebraco, pose['e' + n] || (frente ? -s : 1));
    j['cotovelo' + n] = m[0]; j['mao' + n] = m[1];
    if (pose['k' + n]) { j['joelho' + n] = pose['k' + n]; j['pe' + n] = pose['p' + n]; }
    else if (frente) { j['pe' + n] = pose['p' + n]; j['joelho' + n] = [(anca[0] + pose['p' + n][0]) / 2 + 3 * s, (anca[1] + pose['p' + n][1]) / 2]; }
    else { const p = ik(anca, pose['p' + n], L.coxa, L.canela, pose['j' + n] || -1); j['joelho' + n] = p[0]; j['pe' + n] = p[1]; }
    /* f = direção da ponta do pé em graus (0 = direita, -90 = para cima, 180 = esquerda) */
    const f = pose['f' + n] === undefined ? (frente ? 90 - 50 * s : 0) : pose['f' + n];
    j['ponta' + n] = soma(j['pe' + n], [(frente ? 10 : 20) * Math.cos(rad(f)), (frente ? 5 : 20) * Math.sin(rad(f))]);
  }
  if (pose.esc1) { j.esc1 = pose.esc1; j.esc2 = pose.esc2; }
  for (const k of ['obj1', 'obj2']) if (pose[k]) j[k] = pose[k];
  return j;
}

/* Instante u (0..1): ida e volta pelas poses, com pausa em cada uma. fase = quanto do movimento já foi feito (0..1). */
function poseEm(mov, u) {
  const ps = mov.poses, circular = ps.length >= 6, volta4 = ps.length === 4;
  const seq = circular || volta4 ? ps.concat([ps[0]]) : ps.concat(ps.slice(0, -1).reverse());
  const n = seq.length - 1, x = (u % 1) * n, i = Math.min(Math.floor(x), n - 1);
  let k = x - i;
  if (!circular) { k = Math.min(Math.max((k - 0.2) / 0.6, 0), 1); k = k * k * (3 - 2 * k); }
  const a = seq[i], b = seq[i + 1], r = {};
  for (const c in a) r[c] = b[c] === undefined ? a[c] : mistura(a[c], b[c], k);
  const peso = m => circular ? (1 - Math.cos(2 * Math.PI * m / n)) / 2 : volta4 ? m % 2 : (m <= n / 2 ? m : n - m) / (n / 2);
  return { pose: r, fase: circular ? (1 - Math.cos(2 * Math.PI * u)) / 2 : peso(i) + (peso(i + 1) - peso(i)) * k };
}
const juntas = (mov, u) => esqueleto(mov, poseEm(mov, u).pose);

const n1 = v => { if (!Number.isFinite(v)) throw new Error('coordenada inválida'); return Math.round(v * 10) / 10; };
const P = p => n1(p[0]) + ' ' + n1(p[1]);
/* Peça = { t, fixo: {atributos}, vivo: {atributos que podem mudar} }. A lista tem sempre o mesmo tamanho em todo quadro. */
const linha = (pts, cor, larg, mais) => ({ t: 'path', fixo: Object.assign({ fill: 'none', 'stroke-width': larg, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, mais), vivo: { d: 'M ' + pts.map(P).join(' L '), stroke: cor } });
const forma = (d, cor, mais) => ({ t: 'path', fixo: Object.assign({}, mais), vivo: { d, fill: cor } });
const bola = (p, r, cor, mais) => ({ t: 'circle', fixo: Object.assign({}, mais), vivo: { cx: n1(p[0]), cy: n1(p[1]), r: n1(r), fill: cor } });

const COR = { fundo: '#14141a', cena: '#4a4a55', pele: '#e3ab86', peleT: '#b98463', camisa: '#38a3c9', camisaT: '#236f8b', calca: '#4b5a86', calcaT: '#343f61', cabelo: '#4a3429',
  tenis: '#f4f4f5', tenisT: '#a1a1aa', dor: '#ef4444', seta: '#6c67bd', certo: '#4ade80', erro: '#f87171', ajuda: '#2dd4bf', osso: '#f1ead9', vulto: '#5b86b5', travesseiro: '#e5e7eb' };

function costas(j, corr = 0) { /* curva do tronco, com deslocamento lateral */
  const c = [2 * j.meio[0] - (j.quadril[0] + j.pescoco[0]) / 2, 2 * j.meio[1] - (j.quadril[1] + j.pescoco[1]) / 2];
  return k => {
    const a = entre(entre(j.quadril, c, k), entre(c, j.pescoco, k), k), b = entre(j.quadril, c, k), d = entre(c, j.pescoco, k);
    const t = Math.atan2(d[1] - b[1], d[0] - b[0]);
    return [a[0] - corr * Math.sin(t), a[1] + corr * Math.cos(t), t];
  };
}
const curvaTronco = j => { const f = costas(j); return [0, .25, .5, .75, 1].map(f); };

function maoGrande(a, b, c, cor) {
  const ang = Math.atan2(c[1] - b[1], c[0] - b[0]), comp = dist(b, c);
  const pt = (d, l) => [b[0] + d * Math.cos(ang) - l * Math.sin(ang), b[1] + d * Math.sin(ang) + l * Math.cos(ang)];
  return [linha([a, b], cor, 30), linha([pt(4, 0), pt(comp * .45, 0)], cor, 36),
    ...[[-13, .93], [-4, 1.02], [5, 1], [14, .86]].map(([l, f]) => linha([pt(comp * .45, l), pt(comp * f, l)], cor, 7)),
    linha([pt(12, 15), pt(comp * .5, 28)], cor, 9)];
}
const maoAjuda = (a, b) => [linha([a, b], COR.ajuda, 18), bola(b, 15, COR.ajuda), ...[-9, 0, 9].map(d => linha([[b[0], b[1] + d], [b[0] - 22, b[1] + d]], COR.ajuda, 6))];
function peGrande(t, p, cor) {
  const ang = Math.atan2(p[1] - t[1], p[0] - t[0]), comp = dist(t, p);
  const pt = (d, l) => [t[0] + d * Math.cos(ang) - l * Math.sin(ang), t[1] + d * Math.sin(ang) + l * Math.cos(ang)];
  return [forma('M ' + [pt(-16, -10), pt(8, -18), pt(comp * .75, -4), pt(comp, 4), pt(comp * .92, 18), pt(comp * .4, 18), pt(-16, 18)].map(P).join(' L ') + ' Z', cor, { stroke: cor, 'stroke-width': 10, 'stroke-linejoin': 'round' })];
}

/* Travesseiro que acompanha a pose (obj1/obj2: [x, y, larg, alt]) */
const travesseiros = j => ['obj1', 'obj2'].filter(k => j[k]).map(k => { const [x, y, w, h] = j[k]; const r = Math.min(w, h) / 2;
  return forma(`M ${n1(x - w / 2 + r)} ${n1(y - h / 2)} L ${n1(x + w / 2 - r)} ${n1(y - h / 2)} Q ${n1(x + w / 2)} ${n1(y - h / 2)} ${n1(x + w / 2)} ${n1(y)} Q ${n1(x + w / 2)} ${n1(y + h / 2)} ${n1(x + w / 2 - r)} ${n1(y + h / 2)} L ${n1(x - w / 2 + r)} ${n1(y + h / 2)} Q ${n1(x - w / 2)} ${n1(y + h / 2)} ${n1(x - w / 2)} ${n1(y)} Q ${n1(x - w / 2)} ${n1(y - h / 2)} ${n1(x - w / 2 + r)} ${n1(y - h / 2)} Z`, COR.travesseiro); });

function corpo(mov, j, vulto) {
  const c = vulto ? (() => { const o = {}; for (const k in COR) o[k] = COR.vulto; o.ajuda = '#3d7f7a'; return o; })() : COR;
  if (mov.vista === 'livre') {
    if (mov.forma === 'mao') return [...maoGrande(j.cotovelo, j.punho, j.dedos, c.pele), ...maoAjuda(j.outra0, j.outra).map(p => (vulto && (p.vivo[p.t === 'circle' ? 'fill' : 'stroke'] = c.ajuda), p))];
    return [linha([j.topo, j.joelho], c.calcaT, 40), linha([j.joelho, j.tornozelo], c.pele, 30), ...peGrande(j.tornozelo, j.ponta, c.pele)];
  }
  const lado = mov.vista === 'lado', s = [];
  const perna = n => { const tras = lado && n === 2; return [linha([j['anca' + n], j['joelho' + n], j['pe' + n]], mov.destaca && n === 1 ? (vulto ? c.calca : COR.ajuda) : tras ? c.calcaT : c.calca, 19),
    linha([j['pe' + n], j['ponta' + n]], tras ? c.tenisT : c.tenis, 11)]; };
  const braco = n => { const tras = lado && n === 2, meia = entre(j['ombro' + n], j['cotovelo' + n], .65); return [
    linha([j['ombro' + n], j['cotovelo' + n], j['mao' + n]], tras ? c.peleT : c.pele, 11), bola(j['mao' + n], 7.5, tras ? c.peleT : c.pele),
    linha([j['ombro' + n], meia], tras ? c.camisaT : c.camisa, 16)]; };
  const cabeca = () => { const d = mov.vista === 'lado' ? Math.atan2(j.cabeca[1] - j.pescoco[1], j.cabeca[0] - j.pescoco[0]) : -Math.PI / 2;
    return [linha([j.pescoco, j.cabeca], c.pele, 12), bola(j.cabeca, 18, c.pele)].concat(vulto ? [] : [linha([-1.15, -.75, -.35, 0, .35].map(a => { const t = d + a + (mov.olha === 'esq' ? .4 : lado ? -.15 : .4); return [j.cabeca[0] + 15.5 * Math.cos(t), j.cabeca[1] + 15.5 * Math.sin(t)]; }), c.cabelo, 8)]); };
  s.push(...perna(2)); if (mov.travesseiroNoMeio && !vulto) s.push(...travesseiros(j)); if (lado) s.push(...braco(2));
  s.push(linha(curvaTronco(j), c.camisa, 30));
  if (!lado) s.push(linha([j.ombro2, j.pescoco, j.ombro1], c.camisa, 18), linha([j.anca2, j.quadril, j.anca1], c.calca, 20));
  s.push(...cabeca(), ...perna(1)); if (!lado) s.push(...braco(2)); s.push(...braco(1));
  if (j.esc1 && !vulto) {
    s.push(bola(j.cabeca, 17, c.cabelo));
    for (const [e, d] of [[j.esc1, 1], [j.esc2, -1]]) s.push(bola(e, 9, COR.seta), linha([[e[0] + 52 * d, e[1]], [e[0] + 16 * d, e[1]]], COR.seta, 5), linha([[e[0] + 26 * d, e[1] - 8], [e[0] + 16 * d, e[1]], [e[0] + 26 * d, e[1] + 8]], COR.seta, 5));
  }
  return s;
}

/* ---------- por dentro ---------- */
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const cor2 = (a, b, k) => '#' + hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * k).toString(16).padStart(2, '0')).join('');
const TENSO = '#ef4444', SOLTO = '#2dd4bf', ATIVO = '#fb923c', MEIO = '#6c67bd';

function ossos(mov, j) {
  const o = COR.osso, s = [], osso = (a, b, w = 5) => { s.push(linha([entre(a, b, .06), entre(a, b, .94)], o, w), bola(entre(a, b, .05), w * .95, o), bola(entre(a, b, .95), w * .95, o)); };
  if (mov.vista === 'livre') {
    if (mov.forma === 'mao') {
      const ang = Math.atan2(j.dedos[1] - j.punho[1], j.dedos[0] - j.punho[0]), comp = dist(j.punho, j.dedos);
      const pt = (d, l) => [j.punho[0] + d * Math.cos(ang) - l * Math.sin(ang), j.punho[1] + d * Math.sin(ang) + l * Math.cos(ang)];
      const af = Math.atan2(j.punho[1] - j.cotovelo[1], j.punho[0] - j.cotovelo[0]), v = l => [-l * Math.sin(af), l * Math.cos(af)];
      osso(soma(j.cotovelo, v(-6)), soma(j.punho, v(-6)), 5); osso(soma(j.cotovelo, v(6)), soma(j.punho, v(6)), 4);
      for (const l of [-9, 0, 9]) s.push(bola(pt(9, l), 5, o));
      for (const [l, f] of [[-13, .9], [-4, .98], [5, .96], [14, .82]]) { osso(pt(18, l * .8), pt(comp * .48, l), 3); osso(pt(comp * .52, l), pt(comp * f, l), 2.6); }
    } else {
      osso(j.topo, j.joelho, 9); osso(j.joelho, j.tornozelo, 8);
      const ang = Math.atan2(j.ponta[1] - j.tornozelo[1], j.ponta[0] - j.tornozelo[0]), comp = dist(j.tornozelo, j.ponta);
      const pt = (d, l) => [j.tornozelo[0] + d * Math.cos(ang) - l * Math.sin(ang), j.tornozelo[1] + d * Math.sin(ang) + l * Math.cos(ang)];
      s.push(bola(pt(2, 4), 9, o)); osso(pt(-14, 14), pt(14, 10), 7); osso(pt(20, 4), pt(comp * .62, 6), 5); osso(pt(comp * .66, 8), pt(comp * .95, 11), 4);
    }
    return s;
  }
  for (const n of ['2', '1']) { osso(j['anca' + n], j['joelho' + n], 6); osso(j['joelho' + n], j['pe' + n], 5); osso(j['pe' + n], j['ponta' + n], 3);
    osso(j['ombro' + n], j['cotovelo' + n], 4.5); osso(j['cotovelo' + n], j['mao' + n], 3.6); }
  const f = costas(j);
  for (let i = 1; i <= 11; i++) { const [x, y, t] = f(i / 12); const w = 7.5 - i * .25; s.push(linha([[x - w * Math.sin(t), y + w * Math.cos(t)], [x + w * Math.sin(t), y - w * Math.cos(t)]], o, 4.6, { 'stroke-linecap': 'butt' })); }
  for (const k of [.2, .5, .8]) { const p = entre(j.pescoco, j.cabeca, k * .6), t = Math.atan2(j.cabeca[1] - j.pescoco[1], j.cabeca[0] - j.pescoco[0]); s.push(linha([[p[0] - 5 * Math.sin(t), p[1] + 5 * Math.cos(t)], [p[0] + 5 * Math.sin(t), p[1] - 5 * Math.cos(t)]], o, 3.6, { 'stroke-linecap': 'butt' })); }
  if (mov.vista === 'frente') s.push(linha([j.ombro2, soma(j.pescoco, [0, 3]), j.ombro1], o, 4), linha([j.anca2, soma(j.quadril, [0, -8]), j.anca1], o, 8));
  s.push(bola(j.quadril, 10, 'none', { stroke: o, 'stroke-width': 5 }), bola(j.cabeca, 13, 'none', { stroke: o, 'stroke-width': 4 }));
  if (j.esc1) for (const e of [j.esc1, j.esc2]) s.push(bola(e, 9, o));
  return s;
}

/* Ponto preso ao esqueleto: ["junta"] | ["juntaA","juntaB",k] | ["costas",k], com afastamento lateral. */
function ancora(j, a, lado) {
  if (a[0] === 'costas') { const p = costas(j, lado)(a[1]); return [p[0], p[1]]; }
  if (a.length === 1) return j[a[0]];
  const p = j[a[0]], q = j[a[1]], t = Math.atan2(q[1] - p[1], q[0] - p[0]), m = entre(p, q, a[2]);
  return [m[0] - lado * Math.sin(t), m[1] + lado * Math.cos(t)];
}
function musculos(mov, u) {
  const { pose, fase } = poseEm(mov, u), j = esqueleto(mov, pose), s = [];
  const cor = mov.dentro.tipo === 'fortalece' ? cor2(SOLTO, ATIVO, fase) : fase < .5 ? cor2(TENSO, MEIO, fase * 2) : cor2(MEIO, SOLTO, fase * 2 - 1);
  let centro = null;
  for (const m of mov.dentro.musculos || []) {
    const pts = m.pontos.map(a => ancora(j, a, m.lado || 0));
    const larg = (m.larg || 11) * (mov.dentro.tipo === 'fortalece' ? .8 + .5 * fase : 1.15 - .4 * fase);
    s.push(linha(pts, '#ffffff', larg + 3, { opacity: .25 }), linha(pts, cor, larg, { opacity: .92 }));
    s.push(bola(pts[0], 3.4, '#ffffff'), bola(pts[pts.length - 1], 3.4, '#ffffff'));
    if (!centro) { const i = Math.floor((pts.length - 1) / 2); centro = entre(pts[i], pts[i + 1], .5); }
  }
  if (!centro) centro = mov.dentro.centro ? ancora(j, mov.dentro.centro, 0) : j.quadril;
  return { s, centro, fase, cor };
}
function melhorCanto(mov) {
  const pts = []; for (let i = 0; i < 12; i++) { const j = juntas(mov, i / 12); for (const k in j) if (k !== 'obj1' && k !== 'obj2') pts.push(j[k]); if (mov.vista !== 'livre') pts.push(entre(j.joelho1, j.pe1, .5), entre(j.ombro1, j.cotovelo1, .5), j.cabeca); }
  if (mov.dentro.lente) return mov.dentro.lente;
  return [[62, 62], [338, 62], [62, 238], [338, 238], [200, 62], [200, 238]].map(c => [c, Math.min(...pts.map(p => dist(p, c)))]).sort((a, b) => b[1] - a[1])[0][0];
}
/* Lente: o que acontece de perto. */
function lente(mov, c, m) {
  const R = 50, s = [bola(c, R, '#0b1220', { stroke: '#e5e7eb', 'stroke-width': 3 })], f = m.fase, [x, y] = c;
  if (mov.dentro.tipo === 'mobiliza') {
    if (mov.vista !== 'livre' && mov.dentro.coluna) {
      const t = 13 * f; /* duas vértebras: o espaço entre elas abre de um lado e fecha do outro, e volta */
      for (const [cy, a] of [[-20, -t], [20, t]]) { const r = rad(a), g = p => [x + p[0] * Math.cos(r) - p[1] * Math.sin(r), y + cy + p[0] * Math.sin(r) + p[1] * Math.cos(r)];
        s.push(forma('M ' + [[-22, -10], [22, -10], [20, 0], [22, 10], [-22, 10], [-20, 0]].map(g).map(P).join(' L ') + ' Z', COR.osso, { stroke: '#b7a98f', 'stroke-width': 2, 'stroke-linejoin': 'round' })); }
      s.push(forma(`M ${P([x - 20, y - 6 + 4.5 * f])} Q ${P([x, y - 8])} ${P([x + 20, y - 6 - 4.5 * f])} L ${P([x + 20, y + 6 + 4.5 * f])} Q ${P([x, y + 8])} ${P([x - 20, y + 6 - 4.5 * f])} Z`, '#60a5fa', { opacity: .9 }));
    } else { /* articulação: uma superfície desliza sobre a outra */
      const r = rad(-28 + 56 * f), g = p => [x + p[0] * Math.cos(r) - p[1] * Math.sin(r), y + 4 + p[0] * Math.sin(r) + p[1] * Math.cos(r)];
      s.push(forma(`M ${P([x - 30, y + 14])} Q ${P([x, y + 40])} ${P([x + 30, y + 14])} L ${P([x + 24, y + 36])} Q ${P([x, y + 46])} ${P([x - 24, y + 36])} Z`, COR.osso));
      s.push(linha([[-24, 13], [-12, 21], [0, 24], [12, 21], [24, 13]].map(p => [x + p[0], y + p[1]]), '#60a5fa', 5));
      s.push(linha([g([0, 0]), g([0, -36])], COR.osso, 15), bola([x, y + 4], 16, COR.osso), bola(g([0, 12]), 3, '#b7a98f'));
    }
  } else {
    const alonga = mov.dentro.tipo !== 'fortalece', meia = alonga ? 22 + 18 * f : 38 - 12 * f, onda = alonga ? 6 * (1 - f) : 1.5, w = alonga ? 7 - 2.5 * f : 4 + 4.5 * f;
    for (let i = -2; i <= 2; i++) { const yy = y + i * 11 * (alonga ? 1 - .12 * f : .9 + .2 * f), pts = []; for (let k = 0; k <= 8; k++) pts.push([x - meia + 2 * meia * k / 8, yy + onda * Math.sin(k * Math.PI / 1.0 + Math.PI / 2)]); s.push(linha(pts, m.cor, w)); }
  }
  return s;
}

/* ---------- montagem ---------- */
const fixa = a => Object.entries(a).map(([k, v]) => ` ${k}="${v}"`).join('');
function junta(quadros, seg) { /* lista de quadros (cada um lista de peças) -> elementos com <animate> só no que muda */
  const n = quadros[0].length;
  for (const q of quadros) if (q.length !== n) throw new Error('quadros com número diferente de peças');
  let s = '';
  for (let i = 0; i < n; i++) {
    const p = quadros[0][i]; let anim = '', attrs = '';
    for (const k in p.vivo) {
      const vals = quadros.map(q => q[i].vivo[k]); attrs += ` ${k}="${vals[0]}"`;
      if (seg && vals.some(v => v !== vals[0])) anim += `<animate attributeName="${k}" dur="${seg}s" repeatCount="indefinite" values="${vals.concat([vals[0]]).join(';')}"/>`;
    }
    s += `<${p.t}${fixa(p.fixo)}${attrs}` + (anim ? `>${anim}</${p.t}>` : '/>');
  }
  return s;
}
const texto = (x, y, t, cor, tam) => `<text x="${x}" y="${y}" fill="${esc(cor || '#d4d4d8')}" font-family="system-ui,sans-serif" font-size="${tam || 14}" text-anchor="middle">${esc(t)}</text>`;
const abre = r => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" role="img" aria-label="${esc(r)}"><rect width="400" height="300" rx="14" fill="${COR.fundo}"/>`;
const cena = mov => (mov.cena || []).map(c => `<path d="M ${P([c[1], c[2]])} L ${P([c[3], c[4]])}" stroke="${COR.cena}" stroke-width="6" stroke-linecap="round"/>`).join('');
const rotulos = l => (l || []).map(r => texto(r[0], r[1], r[2], r[3])).join('');
function seta(mov) {
  if (mov.semSeta) return '';
  const fim = mov.poses.length >= 6 ? .85 : mov.poses.length === 4 ? .25 : .5, pts = [];
  for (let i = 0; i <= 24; i++) pts.push(juntas(mov, fim * i / 24)[mov.foco]);
  const b = pts[24]; let a = null;
  for (let i = 23; i >= 0; i--) if (dist(pts[i], b) > 6) { a = pts[i]; break; }
  if (!a) return '';
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), pt = d => [b[0] - 13 * Math.cos(ang + d), b[1] - 13 * Math.sin(ang + d)];
  const pc = l => `<path d="M ${l.map(P).join(' L ')}" fill="none" stroke="${COR.seta}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"`;
  return `<g${mov.setaDy ? ` transform="translate(0 ${n1(mov.setaDy)})"` : ''}>${pc(pts)} stroke-dasharray="6 7"/>${pc([pt(.5), b, pt(-.5)])}/></g>`;
}
const marca = certo => `<g><rect x="12" y="12" width="${certo ? 92 : 142}" height="28" rx="14" fill="${certo ? '#14532d' : '#7f1d1d'}"/><path d="${certo ? 'M 25 26 L 31 32 L 41 20' : 'M 26 20 L 38 32 M 38 20 L 26 32'}" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/><text x="49" y="31" fill="#fff" font-family="system-ui,sans-serif" font-size="14" font-weight="700">${certo ? 'Certo' : 'Erro comum'}</text></g>`;

const N = 30, SEG = 7;
const quadrosDe = (f, parado) => parado !== undefined ? [f(parado)] : Array.from({ length: N }, (_, i) => f(i / N));
const comPoses = (mov, poses) => Object.assign({}, mov, { poses });
function doErro(mov) { /* patches por pose: o que muda em relação ao certo */
  const m = mov.erro.muda || [];
  return Object.assign(comPoses(mov, mov.poses.map((p, i) => Object.assign({}, p, m[i] || {}))), { rotulos: mov.erro.rotulos });
}
function svgCerto(mov, parado) {
  const q = quadrosDe(u => { const j = juntas(mov, u); return [...(mov.travesseiroNoMeio ? [] : travesseiros(j)), ...corpo(mov, j)]; }, parado);
  return abre(mov.nome + ': como fazer') + cena(mov) + junta(q, parado === undefined && SEG) + seta(mov) + rotulos(mov.rotulos) + marca(true) + '</svg>';
}
function svgErro(mov, parado) {
  const e = doErro(mov), q = quadrosDe(u => { const j = juntas(e, u); return [...(mov.travesseiroNoMeio ? [] : travesseiros(j)), ...corpo(e, j)]; }, parado);
  return abre(mov.nome + ': erro comum') + cena(mov) + junta(q, parado === undefined && SEG) + rotulos(e.rotulos) + marca(false) + '</svg>';
}
function svgDentro(mov, parado) {
  const c = melhorCanto(mov);
  const vulto = quadrosDe(u => { const j = juntas(mov, u); return corpo(mov, j, true); }, parado);
  const cima = quadrosDe(u => { const j = juntas(mov, u), m = musculos(mov, u); const t = Math.atan2(m.centro[1] - c[1], m.centro[0] - c[0]);
    return [...ossos(mov, j), ...m.s, linha([[c[0] + 52 * Math.cos(t), c[1] + 52 * Math.sin(t)], m.centro], '#e5e7eb', 2, { 'stroke-dasharray': '4 5' }), ...lente(mov, c, m)]; }, parado);
  const s = parado === undefined && SEG;
  return abre(mov.nome + ': por dentro, ilustração') + cena(mov) + `<g opacity=".42">${junta(vulto, s)}</g>` + junta(cima, s) + `<text x="388" y="290" text-anchor="end" fill="#a1a1aa" font-family="system-ui,sans-serif" font-size="11">Ilustração simplificada</text></svg>`;
}
const LADO = { certo: svgCerto, erro: svgErro, dentro: svgDentro };
module.exports = { juntas, poseEm, svgCerto, svgErro, svgDentro, LADO, dist, L, doErro };
