import { el, cartaoExercicio, BIB } from '../web/comum.js';
const $ = i => document.getElementById(i), r = $('r');
const [R, E] = await Promise.all(['regras.json', 'exercicios.json'].map(a => fetch(BIB + a).then(x => x.json())));
const G = window.criarRegras(R), nome = i => R.regioes.find(x => x.id === i).nome;
const mostra = (...n) => { r.replaceChildren(...n); r.focus({ preventScroll: true }); r.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); };
const bt = (t, f, c) => el('button', { type: 'button', class: c, onclick: f }, t);
const alerta = n => mostra(el('div', { class: 'cartao alerta', role: 'alert' }, el('h2', {}, { vida: 'Você não está só', urgente: 'Pare: isso pode ser urgente', avaliar: 'Antes, uma avaliação' }[n]), el('p', {}, R.textos[n])));
function triagem(id) {
  const itens = G.perguntas(id);
  mostra(el('div', { class: 'cartao' }, el('h2', {}, nome(id)), el('p', {}, el('b', {}, 'Antes de qualquer movimento: você tem algum destes sinais?'), ' Toque no que tiver.'),
    el('div', { class: 'acoes', style: 'flex-direction:column;align-items:stretch' }, itens.map(([t, n]) => el('button', { type: 'button', class: 'leve', style: 'text-align:left', onclick: () => alerta(n) }, t))), el('p', {}), bt('Não tenho nenhum desses', () => exemplos(id))));
}
function exemplos(id) {
  const l = E.filter(e => e.regiao === id && e.fonte?.url);
  mostra(el('h2', {}, nome(id)), el('p', {}, 'Comece pelo jeito certo. Depois veja o erro comum e o que acontece por dentro.'), ...l.map(e => el('div', { style: 'margin-bottom:18px' }, cartaoExercicio({ ...e, erro: e.erro.texto, foto: true }, BIB, { largo: true }))),
    el('p', { class: 'cartao' }, el('b', {}, 'Na versão com fisioterapeuta, '), 'você conta depois como foi, a dor de 0 a 10 fica registrada e ele acompanha pelo painel. ', el('a', { href: 'https://linnoff88-dev.github.io/arckhe-onde-doi-clinica/app/painel/' }, 'Ver o painel de exemplo')));
}
function ler(t) {
  const x = G.entender(t);
  if (x.nivel) return alerta(x.nivel);
  if (x.regioes.length === 1) return triagem(x.regioes[0]);
  if (x.regioes.length > 1) return mostra(el('div', { class: 'cartao' }, el('h2', {}, 'Onde dói mais?'), el('div', { class: 'acoes' }, x.regioes.map(i => bt(nome(i), () => triagem(i), 'leve')))));
  mostra(el('p', { class: 'cartao' }, 'Não entendi o lugar. Escreva a parte do corpo ou toque em um dos botões acima.'));
}
$('ops').append(...R.regioes.map(x => bt(x.nome.replace(/ \(.*/, ''), () => triagem(x.id), 'leve')));
$('f').onsubmit = ev => { ev.preventDefault(); if ($('t').value.trim()) ler($('t').value); };
const q = new URLSearchParams(location.search).get('dor'); if (q) { $('t').value = q.slice(0, 300); ler(q); }
