import { el, api as rede, cartaoExercicio, quando } from './comum.js';
const app = document.getElementById('app'), EX = document.documentElement.dataset.exemplo;
let exemplo = null, aba = 'hoje', pessoa = null, acervo = null, recado = '';
async function api(rota, corpo) { /* no exemplo do site, os dados são fictícios e nada é gravado */
  if (!EX) return rede(rota, corpo);
  exemplo ||= await (await fetch(EX)).json();
  if (corpo) throw new Error('Este é o painel de exemplo: aqui nada é gravado. No seu computador, o botão funciona.');
  const m = rota.match(/pessoa\/(\d+)$/);
  return m ? exemplo.fichas[m[1]] : rota.endsWith('resumo') ? exemplo.resumo : exemplo.biblioteca;
}
const NIVEL = { vida: ['bad', 'Risco de vida'], urgente: ['bad', 'Urgente'], avaliar: ['av', 'Avaliar antes'] };
const ORIGEM = { site: 'site', email: 'e-mail', telegram: 'Telegram', whatsapp: 'WhatsApp', painel: 'painel' };
const selo = (c, t) => el('span', { class: 'selo ' + c }, t);
const bt = (t, f, c) => el('button', { type: 'button', class: c, onclick: f }, t);

function login(msg = '') {
  const s = el('input', { type: 'password', id: 'senha', autocomplete: 'current-password', required: true }), e = el('p', { class: 'erro', role: 'alert' }, msg);
  app.replaceChildren(el('main', { style: 'max-width:420px' }, el('form', { class: 'cartao', onsubmit: async ev => { ev.preventDefault(); try { await rede('/api/painel/entrar', { senha: s.value }); ir('hoje'); } catch (x) { e.textContent = x.message; } } },
    el('h1', {}, 'Painel do fisioterapeuta'), el('label', { for: 'senha' }, 'Senha'), s, e, el('button', {}, 'Entrar'))));
  s.focus();
}
async function ir(a, p = null) { aba = a; pessoa = p; await pinta(); scrollTo(0, 0); }
async function faz(rota, corpo, ok) { try { const r = await api(rota, corpo); recado = typeof ok === 'function' ? ok(r) : ok || ''; await pinta(); return r; } catch (e) { recado = e.message; if (e.status === 401) return login(); mostraRecado(); } }
const mostraRecado = () => { const r = document.getElementById('recado'); if (r) { r.textContent = recado; r.hidden = !recado; if (recado) r.scrollIntoView({ block: 'nearest' }); } };

async function pinta() {
  try {
    const r = await api('/api/painel/resumo');
    const corpo = pessoa ? await ficha(pessoa) : aba === 'pessoas' ? pessoas(r) : aba === 'biblioteca' ? await biblioteca() : hoje(r);
    const nav = [['hoje', 'Hoje'], ['pessoas', 'Pessoas'], ['biblioteca', 'Biblioteca' + (r.rascunhos ? ` (${r.rascunhos} para revisar)` : '')]];
    app.replaceChildren(...[EX && el('div', { class: 'faixa' }, 'Painel de exemplo, com pessoas fictícias. Nada aqui é real nem é gravado.'),
      el('header', { class: 'topo' }, el('b', {}, 'Onde Dói Clínica'), el('nav', { class: 'tab' }, nav.map(([k, t]) => el('button', { type: 'button', 'aria-current': !pessoa && aba === k ? 'page' : null, onclick: () => { recado = ''; ir(k); } }, t))),
        el('span', { class: 'd' }, !EX && bt('Sair', async () => { await rede('/api/painel/sair', {}); login(); }, 'leve'))),
      el('main', {}, el('p', { id: 'recado', class: 'cartao', role: 'status', hidden: true }), corpo)].filter(Boolean));
    mostraRecado();
  } catch (e) { if (e.status === 401) login(); else app.replaceChildren(el('main', {}, el('p', { class: 'erro' }, e.message), bt('Tentar de novo', pinta))); }
}

function hoje(r) {
  const n = (v, t) => el('div', { class: 'cartao' }, el('b', {}, String(v)), t);
  const media = r.pessoas.map(p => p.dores.at(-1)).filter(x => x !== undefined);
  return el('div', {}, el('h1', {}, 'Hoje'), el('div', { class: 'nums' }, n(r.alertas.length, 'alertas abertos'), n(r.fila.length, 'na fila de atendimento'), n(r.pessoas.length, 'pessoas acompanhadas'), n(media.length ? (media.reduce((a, b) => a + b, 0) / media.length).toFixed(1).replace('.', ',') : '–', 'dor média agora'), n(r.pessoas.filter(p => p.sem_noticia).length, 'sem notícia há 3 dias')),
    el('div', { class: 'col' },
      el('section', {}, el('h2', {}, 'Precisa de você'), r.alertas.length ? el('ul', { class: 'lista' }, r.alertas.map(a => el('li', { class: 'cartao item' }, el('div', {}, selo(...NIVEL[a.nivel]), ' ', el('b', {}, a.nome || 'Sem nome'), el('div', {}, '“' + a.texto + '”'), el('div', { class: 'pq mut' }, quando(a.quando) + ' · exercícios em pausa')), bt('Abrir ficha', () => ir('hoje', a.pessoa_id))))) : el('p', { class: 'cartao' }, 'Nenhum alerta aberto.')),
      el('section', {}, el('h2', {}, 'Fila de atendimento'), r.fila.length ? el('ul', { class: 'lista' }, r.fila.map(f => el('li', { class: 'cartao item' }, el('div', {}, el('b', {}, f.nome || 'Sem nome'), el('div', {}, f.motivo), el('div', { class: 'pq mut' }, quando(f.quando) + ' · veio por ' + ORIGEM[f.origem])), bt('Responder', () => ir('hoje', f.pessoa_id)), bt('Já atendi', () => faz('/api/painel/fila/' + f.id, {}), 'leve')))) : el('p', { class: 'cartao' }, 'Fila vazia.'),
        r.emails_recusados?.length > 0 && el('div', { class: 'cartao' }, el('b', {}, 'E-mails que não entraram'), el('p', {}, 'O seu provedor não confirmou o domínio de quem mandou. Eles continuam não lidos na caixa da clínica; confira lá: ' + r.emails_recusados.map(e => `${e.remetente} (${quando(e.quando)})`).join(', ')), bt('Já conferi', () => faz('/api/painel/emails-vistos', {}), 'leve')),
        el('p', { class: 'pq mut' }, 'Canais: site ligado · ' + Object.entries(r.canais).map(([c, l]) => ORIGEM[c] + (l ? ' ligado' : ' desligado')).join(' · ')))));
}
function pessoas(r) {
  const lista = el('ul', { class: 'lista' }), b = el('input', { type: 'search', placeholder: 'Procurar pelo nome', 'aria-label': 'Procurar pelo nome', oninput: () => enche() });
  const enche = () => lista.replaceChildren(...r.pessoas.filter(p => p.nome.toLowerCase().includes(b.value.toLowerCase())).map(p => el('li', { class: 'cartao item' },
    el('div', {}, el('b', {}, p.nome), ' ', p.alertas ? selo('bad', 'Alerta') : p.espera ? selo('av', 'Esperando') : p.sem_noticia ? selo('', 'Sem notícia') : selo('ok', 'Em dia'), el('div', { class: 'mut' }, (p.regiao || 'ainda não disse onde dói') + ' · última mensagem ' + quando(p.ultima_em))),
    el('div', {}, p.dores.length ? 'dor ' + p.dores.slice(-5).join(' → ') : 'sem nota de dor'), bt('Abrir', () => ir('pessoas', p.id), 'leve'))));
  enche(); return el('div', {}, el('h1', {}, 'Pessoas'), b, el('p', {}), r.pessoas.length ? lista : el('p', { class: 'cartao' }, 'Ninguém ainda. Para conhecer o painel com pessoas fictícias, rode ./clinica exemplo.'));
}
function grafico(rs) {
  const d = rs.filter(r => r.dor !== null); if (!d.length) return el('p', { class: 'mut' }, 'Ainda sem nota de dor.');
  const W = 560, H = 190, x = i => 34 + (d.length === 1 ? 0 : i * (W - 60) / (d.length - 1)), y = v => 14 + (10 - v) * 14.5, NS = 'http://www.w3.org/2000/svg';
  const s = document.createElementNS(NS, 'svg'), a = (t, at, tx) => { const e = document.createElementNS(NS, t); for (const k in at) e.setAttribute(k, at[k]); if (tx) e.textContent = tx; s.append(e); };
  s.setAttribute('viewBox', `0 0 ${W} ${H}`); s.setAttribute('class', 'dor'); s.setAttribute('role', 'img'); s.setAttribute('aria-label', 'Dor ao longo do tempo: ' + d.map(r => r.dor).join(', '));
  for (const v of [0, 5, 10]) { a('line', { x1: 28, x2: W - 10, y1: y(v), y2: y(v), stroke: 'currentColor', 'stroke-opacity': .18 }); a('text', { x: 4, y: y(v) + 4 }, String(v)); }
  a('polyline', { points: d.map((r, i) => x(i) + ',' + y(r.dor)).join(' '), fill: 'none', stroke: '#6c67bd', 'stroke-width': 3 });
  const passo = Math.ceil(d.length / 8);
  d.forEach((r, i) => { a('circle', { cx: x(i), cy: y(r.dor), r: 5, fill: '#6c67bd' }); a('text', { x: x(i) - 4, y: y(r.dor) - 9 }, String(r.dor)); if (i % passo === 0) a('text', { x: x(i) - 14, y: H - 4 }, r.quando.slice(8, 10) + '/' + r.quando.slice(5, 7)); });
  return s;
}
async function ficha(id) {
  const [f, b] = await Promise.all([api('/api/painel/pessoa/' + id), api('/api/painel/biblioteca')]); acervo = b.exercicios;
  const nome = i => acervo.find(e => e.id === i)?.nome || i, R = `/api/painel/pessoa/${id}`, abertos = f.alertas.filter(a => !a.resolvido_em), podem = acervo.filter(e => e.pode_ir), ini = (f.regiao || '').split(',')[0];
  podem.sort((a, c) => (c.regiao === ini) - (a.regiao === ini));
  const marca = (pref, sel) => el('div', { class: 'escolhas' }, podem.map(e => el('label', { class: 'caixa', style: 'margin:0' }, el('input', { type: 'checkbox', name: pref, value: e.id, checked: sel.has(e.id) }), el('span', {}, e.nome, el('span', { class: 'pq mut' }, ' · ' + e.dose)))));
  const lidos = (p, n) => [...p.querySelectorAll(`input[name=${n}]:checked`)].map(i => i.value);
  const env = marca('env', new Set()), pl = marca('pl', new Set(f.plano.map(p => p.exercicio)));
  const msg = el('textarea', { rows: 3, 'aria-label': 'Resposta para a pessoa', placeholder: 'Escreva a sua resposta' }), nota = el('textarea', { rows: 2, 'aria-label': 'Anotação', placeholder: 'Só você vê' });
  const fez = f.registros.filter(r => r.fez === 1).length, nfez = f.registros.filter(r => r.fez === 0).length;
  const conv = el('div', { class: 'conversa', tabindex: 0, 'aria-label': 'Conversa' }, f.mensagens.map(m => el('div', { class: 'fala ' + m.autor }, el('div', { class: 'pq mut' }, ({ pessoa: f.nome || 'Pessoa', fisio: 'Você', sistema: 'Sistema' })[m.autor] + ' · ' + quando(m.quando) + ' · ' + ORIGEM[m.canal]), m.texto, m.exercicios && el('div', { class: 'pq' }, '▸ ' + m.exercicios.split(',').map(nome).join(' · ')))));
  requestAnimationFrame(() => { conv.scrollTop = conv.scrollHeight; });
  return el('div', {}, bt('← Voltar', () => { recado = ''; ir(aba); }, 'leve'), el('h1', { style: 'margin-top:14px' }, f.nome || 'Sem nome', ' ', f.situacao === 'pausada' ? selo('bad', 'Exercícios em pausa') : selo('ok', 'Liberada')),
    el('p', { class: 'mut' }, `${f.contato} (${f.contato_validado ? 'confirmado' : f.origem === 'site' ? 'só digitado, não confirmado' : 'veio pelo canal'}) · chegou por ${ORIGEM[f.origem]} em ${quando(f.criada_em)}`),
    f.mesmo_contato.map(o => el('div', { class: 'cartao' }, `A ficha ${o} tem o mesmo contato. Confirme com a pessoa antes de juntar: o contato não foi validado. `, el('div', { class: 'acoes' }, bt('Ver a outra', () => ir(aba, o), 'leve'), bt('Juntar nesta', () => confirm('Você confirmou que são a mesma pessoa? O histórico das duas vira um só, os acessos antigos caem e sai um código novo.') && faz(R + '/juntar', { outra: o, confirmo: true }, r => 'Fichas juntas. Entregue este código à pessoa: ' + r.codigo), 'leve')))),
    abertos.map(a => { const c = el('textarea', { rows: 2, 'aria-label': 'O que você fez', placeholder: 'O que você orientou ou decidiu' }), l = el('input', { type: 'checkbox' });
      return el('section', { class: 'cartao', style: 'border-color:var(--bad);margin:12px 0' }, selo(...NIVEL[a.nivel]), ' ', quando(a.quando), el('p', {}, '“' + a.texto + '”'), c, el('label', { class: 'caixa' }, l, 'Liberar os exercícios (a conversa refaz a triagem; o que você enviar daqui vai na hora)'), bt('Resolver alerta', () => faz('/api/painel/alerta/' + a.id, { conduta: c.value, liberar: l.checked }, 'Alerta resolvido e registrado.'))); }),
    f.situacao === 'pausada' && !abertos.length && bt('Liberar os exercícios', () => faz(R + '/liberar', {}, 'Liberada. A conversa refaz a triagem antes de mandar exercício.')),
    el('div', { class: 'col', style: 'margin-top:14px' },
      el('div', {}, el('section', { class: 'cartao' }, el('h2', {}, 'Conversa'), conv, el('h3', { style: 'margin-top:14px' }, 'Responder'), msg, el('details', {}, el('summary', { style: 'padding:10px 0;cursor:pointer' }, 'Mandar exercícios junto'), env),
        el('div', { class: 'acoes' }, bt('Enviar', () => faz(R + '/enviar', { texto: msg.value, exercicios: lidos(env, 'env') }, r => 'Enviado (' + r.status + ').'))), f.saida.length > 0 && el('p', { class: 'pq mut' }, 'Últimas saídas: ' + f.saida.slice(0, 3).map(s => `${ORIGEM[s.canal]} ${s.status}`).join(' · ')))),
      el('div', {}, el('section', { class: 'cartao' }, el('h2', {}, 'Dor de 0 a 10'), grafico(f.registros), el('p', {}, `Fez os movimentos: ${fez} ${fez === 1 ? 'vez' : 'vezes'}. Não conseguiu: ${nfez}.`)),
        el('section', { class: 'cartao' }, el('h2', {}, 'Plano desta pessoa'), el('p', { class: 'pq mut' }, 'Com plano, o sistema só manda estes. Sem plano, usa os exemplos da região.'), pl, el('div', { class: 'acoes' }, bt('Guardar plano', () => faz(R + '/plano', { itens: lidos(pl, 'pl').map(e => ({ exercicio: e, dose: f.plano.find(p => p.exercicio === e)?.dose })) }, 'Plano guardado.')))),
        el('section', { class: 'cartao' }, el('h2', {}, 'Já recebeu'), f.envios.length ? el('ul', {}, f.envios.map(e => el('li', {}, nome(e.exercicio), el('span', { class: 'pq mut' }, ` · ${quando(e.quando)} · ${e.por}`)))) : 'Nenhum exercício ainda.'),
        el('section', { class: 'cartao' }, el('h2', {}, 'Suas anotações'), f.notas.map(n => el('div', { class: 'fala' }, el('div', { class: 'pq mut' }, quando(n.quando)), n.texto)), f.alertas.filter(a => a.resolvido_em).map(a => el('div', { class: 'fala' }, el('div', { class: 'pq mut' }, 'Alerta resolvido em ' + quando(a.resolvido_em)), `“${a.texto}” → ${a.conduta}`)), nota, el('div', { class: 'acoes' }, bt('Anotar', () => faz(R + '/nota', { texto: nota.value }), 'leve'))),
        el('section', { class: 'cartao' }, el('h2', {}, 'Acesso e dados'), el('div', { class: 'acoes' }, bt('Gerar código novo', () => confirm('O código antigo e os acessos abertos deixam de valer. Continuar?') && faz(R + '/codigo', {}, r => 'Entregue este código à pessoa: ' + r.codigo), 'leve'), bt('Apagar ficha', () => confirm('Apagar a ficha e toda a conversa? Não dá para desfazer.') && faz(R + '/apagar', { confirmo: true }, 'Ficha apagada.').then(r => r && ir('pessoas')), 'perigo'))))));
}
async function biblioteca() {
  const l = (await api('/api/painel/biblioteca')).exercicios, por = el('input', { id: 'por', autocomplete: 'name' }), S = { semente: ['ok', 'Da biblioteca, com fonte'], aprovado: ['ok', 'Aprovado'], rascunho: ['av', 'Rascunho: não vai para ninguém'], recusado: ['bad', 'Fora de uso'] };
  l.sort((a, b) => (b.situacao === 'rascunho') - (a.situacao === 'rascunho'));
  const dec = (e, v) => faz('/api/painel/biblioteca/' + e.id, { veredito: v, por: por.value }, v === 'aprovado' ? `${e.nome}: aprovado.` : `${e.nome}: fora de uso.`);
  return el('div', {}, el('h1', {}, 'Biblioteca'), el('p', {}, 'Exemplo novo criado por IA entra como rascunho e só chega às pessoas depois que você confere e aprova. Sem fonte, não dá para aprovar. Se o texto, o desenho ou a foto mudar, a aprovação cai.'),
    el('label', { for: 'por' }, 'Seu nome e registro, para aprovar ou tirar de uso'), por, el('p', {}),
    el('div', { class: 'bib' }, l.map(e => el('div', {}, selo(...S[e.situacao]), e.feito_por && el('span', { class: 'pq mut' }, ' feito por ' + e.feito_por), cartaoExercicio(e), e.decisao && el('p', { class: 'pq mut' }, `${e.decisao.veredito} por ${e.decisao.por} em ${quando(e.decisao.quando)}`),
      el('div', { class: 'acoes' }, !['aprovado', 'semente'].includes(e.situacao) && bt('Aprovar', () => dec(e, 'aprovado')), e.situacao !== 'recusado' && bt('Tirar de uso', () => dec(e, 'recusado'), 'leve'))))));
}
pinta();
