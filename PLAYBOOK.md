# Playbook: da pasta vazia ao painel funcionando

Aqui você constrói uma versão pequena do Onde Dói Clínica e entende cada peça. No fim, um pedido pronto leva a IA dessa
versão até o kit completo.

## 1. O que você vai construir

Um site de conversa que faz a triagem, manda o exercício aprovado e grava tudo, e um painel com senha. Roda no seu
computador, com Python puro e um arquivo de banco.

```
pessoa ──► conversa.py ──► sinal de alerta? ──sim──► pausa + alerta ──┐
              │                                                       ▼
              └─não─► nota da dor ─► exercício APROVADO ─► gravado ─► painel (senha)
                                          ▲
             IA cria rascunho ─► profissional confere e aprova
```

## 2. Antes de começar

- **Ter:** Python 3.10 ou mais novo e um terminal. Nada para instalar além disso.
- **Custo:** zero. A IA é opcional e usa a sua assinatura.
- **Testado em:** Linux, Python 3.12, em 27/12/2026, seguindo este arquivo numa pasta vazia.
- **Quem faz:** 🧠 você · ⚙️ programa · 🤖 Claude Code ou Codex.

## 3. A pasta no fim

```
mini-clinica/
├── regras.json     regiões, sinais de alerta e exercícios com fonte e situação
├── conversa.py     a conversa e o banco
├── servidor.py     o site, o painel e a senha
└── teste.py        o que não pode quebrar
```

## 4. Passos

### Passo 1: criar a pasta e as regras 🧠

As regras ficam fora do código, para o profissional poder ler e corrigir. Um exercício sem `"aprovado": true` nunca sai.

```bash
mkdir -p mini-clinica && cd mini-clinica
```

Arquivo `regras.json`:

```json
{
  "regioes": {
    "joelho": {"palavras": ["joelho"], "sinais": ["Dor no peito ou falta de ar", "Queda ou batida antes da dor", "Não consegue apoiar a perna"]},
    "lombar": {"palavras": ["lombar", "costas"], "sinais": ["Dor no peito ou falta de ar", "Dormência na região genital", "Mudança para urinar ou evacuar"]}
  },
  "alerta": ["dor no peito", "falta de ar", "dormencia", "formig", "febre", "cai ", "nao consigo"],
  "exercicios": [
    {"id": "esticar-perna", "regiao": "joelho", "nome": "Esticar a perna sentado", "dose": "conte até 10, 10 vezes por perna", "fonte": "https://www.arthritis-uk.org/media/23932/keep-moving-poster.pdf", "aprovado": true},
    {"id": "joelho-ao-peito", "regiao": "lombar", "nome": "Joelho ao peito", "dose": "5 segundos, 5 vezes de cada lado", "fonte": "https://www.arthritis-uk.org/media/23932/keep-moving-poster.pdf", "aprovado": true},
    {"id": "novo-da-ia", "regiao": "joelho", "nome": "Rascunho da IA", "dose": "?", "fonte": "", "aprovado": false}
  ]
}
```

Confira: `python3 -c "import json;print(len(json.load(open('regras.json'))['exercicios']))"` → `3`

### Passo 2: escrever a conversa e o registro 🧠

Cada mensagem passa primeiro pelos sinais de alerta, em qualquer etapa. A ficha guarda em que ponto a conversa está.

Arquivo `conversa.py`:

```python
import hashlib, json, re, secrets, sqlite3, unicodedata
from pathlib import Path

R = json.loads((Path(__file__).parent / 'regras.json').read_text(encoding='utf-8'))
resumo = lambda t: hashlib.sha256(t.encode()).hexdigest()


def abrir(arquivo='clinica.db'):
    db = sqlite3.connect(arquivo)
    db.row_factory = sqlite3.Row
    db.executescript('''CREATE TABLE IF NOT EXISTS pessoas(id INTEGER PRIMARY KEY, contato TEXT, token TEXT, etapa TEXT DEFAULT 'dor', regiao TEXT);
        CREATE TABLE IF NOT EXISTS mensagens(id INTEGER PRIMARY KEY, pessoa INTEGER, autor TEXT, texto TEXT, quando TEXT DEFAULT CURRENT_TIMESTAMP);
        CREATE TABLE IF NOT EXISTS dores(pessoa INTEGER, nota INTEGER, quando TEXT DEFAULT CURRENT_TIMESTAMP);
        CREATE TABLE IF NOT EXISTS alertas(id INTEGER PRIMARY KEY, pessoa INTEGER, texto TEXT);''')
    return db


def cadastrar(db, contato):
    """Sempre uma ficha nova: digitar o contato de outra pessoa não abre a conversa dela."""
    t = secrets.token_urlsafe(24)
    db.execute('INSERT INTO pessoas(contato,token) VALUES (?,?)', (contato, resumo(t)))
    return t


def limpo(t):
    t = unicodedata.normalize('NFD', t.lower())
    return ' ' + re.sub(r'[^a-z0-9 ]+', ' ', re.sub(r'[\u0300-\u036f]', '', t)) + ' '


def exercicios(regiao):
    return [e for e in R['exercicios'] if e['regiao'] == regiao and e['aprovado'] and e['fonte'].startswith('https://')]


def responder(db, token, texto):
    p = db.execute('SELECT * FROM pessoas WHERE token=?', (resumo(token),)).fetchone()
    if not p:
        raise PermissionError('token')
    db.execute('INSERT INTO mensagens(pessoa,autor,texto) VALUES (?,?,?)', (p['id'], 'pessoa', texto))
    r = _decidir(db, p, limpo(texto), texto)
    db.execute('INSERT INTO mensagens(pessoa,autor,texto) VALUES (?,?,?)', (p['id'], 'sistema', r))
    return r


def _etapa(db, p, etapa, regiao=None):
    db.execute('UPDATE pessoas SET etapa=?, regiao=COALESCE(?,regiao) WHERE id=?', (etapa, regiao, p['id']))


def _pausa(db, p, texto):
    db.execute('INSERT INTO alertas(pessoa,texto) VALUES (?,?)', (p['id'], texto))
    _etapa(db, p, 'pausa')
    return 'Não faça exercícios agora. Procure avaliação; em urgência, ligue 192. O fisioterapeuta vê este aviso no painel.'


def _decidir(db, p, t, original):
    if any(a in t for a in R['alerta']):
        return _pausa(db, p, original)
    if p['etapa'] == 'pausa':
        return 'Os exercícios estão em pausa até o fisioterapeuta liberar.'
    if p['etapa'] == 'triagem':
        if t.split()[:1] == ['sim']:
            return _pausa(db, p, 'Disse SIM na triagem de ' + p['regiao'])
        if t.split() not in (['nao'], ['nenhum']):
            return 'Responda SIM ou NÃO.'
        _etapa(db, p, 'nota')
        return 'De 0 a 10, quanto dói agora?'
    nota = re.search(r' (10|\d) ', t)
    if p['etapa'] in ('nota', 'acompanha') and nota:
        n = int(nota[1])
        db.execute('INSERT INTO dores(pessoa,nota) VALUES (?,?)', (p['id'], n))
        if n >= 8:
            return _pausa(db, p, f'Dor {n} de 10')
        if p['etapa'] == 'acompanha':
            return f'Anotei: dor {n} de 10.'
        _etapa(db, p, 'acompanha')
        return 'Faça assim:\n' + '\n'.join(f"{e['nome']}: {e['dose']}. Fonte: {e['fonte']}" for e in exercicios(p['regiao'])) + '\nPare se a dor aumentar. Depois volte e me diga a dor.'
    for regiao, d in R['regioes'].items():
        if any(w in t for w in d['palavras']):
            _etapa(db, p, 'triagem', regiao)
            return 'Você tem algum destes sinais?\n- ' + '\n- '.join(d['sinais']) + '\nResponda SIM ou NÃO.'
    return 'De 0 a 10, quanto dói agora?' if p['etapa'] in ('nota', 'acompanha') else 'Em que parte do corpo dói?'
```

Confira: `python3 -c "import conversa as c;d=c.abrir(':memory:');t=c.cadastrar(d,'a@b.c');print(c.responder(d,t,'dói o joelho').splitlines()[0])"` → `Você tem algum destes sinais?`

### Passo 3: testar o que não pode quebrar ⚙️

Arquivo `teste.py`:

```python
import unittest
import conversa as c


class Mini(unittest.TestCase):
    def setUp(self):
        self.db = c.abrir(':memory:')
        self.addCleanup(self.db.close)
        self.t = c.cadastrar(self.db, 'ana@exemplo.invalid')

    def fala(self, *l):
        for x in l:
            r = c.responder(self.db, self.t, x)
        return r

    def test_triagem_vem_antes(self):
        self.assertNotIn('Fonte', self.fala('dói o joelho'))
        self.assertIn('Fonte', self.fala('não', '4'))

    def test_alerta_pausa_em_qualquer_hora(self):
        self.fala('dói o joelho', 'não', '4', 'agora sinto dor no peito')
        self.assertIn('pausa', self.fala('dói o joelho'))

    def test_rascunho_nao_sai(self):
        self.assertNotIn('Rascunho', self.fala('dói o joelho', 'não', '4'))

    def test_contato_nao_abre_conversa(self):
        outro = c.cadastrar(self.db, 'ana@exemplo.invalid')
        self.assertNotEqual(outro, self.t)
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM pessoas').fetchone()[0], 2)
        with self.assertRaises(PermissionError):
            c.responder(self.db, 'ana@exemplo.invalid', 'oi')


unittest.main()
```

Confira: `python3 teste.py` → `Ran 4 tests` e `OK`

### Passo 4: abrir o site e o painel ⚙️

A senha vem do ambiente e o servidor não sobe sem ela. Ele escuta só no seu computador.

Arquivo `servidor.py`:

```python
import base64, hmac, html, json, os, sys
from http.server import BaseHTTPRequestHandler, HTTPServer
import conversa as c

SENHA = os.environ.get('SENHA_PAINEL', '')
if len(SENHA) < 10:
    sys.exit('Defina SENHA_PAINEL com 10 letras ou mais.')
PAGINA = '''<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Onde dói?</title>
<h1>Onde dói?</h1><div id="m" style="white-space:pre-line"></div><form id="f"><input id="t" placeholder="Seu e-mail ou telefone" required><button>Enviar</button></form>
<script>let k;const p=(q,t)=>{const d=document.createElement('p');d.textContent=q+': '+t;m.append(d)};
f.onsubmit=async e=>{e.preventDefault();const x=t.value;t.value='';const r=await(await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(k?{token:k,texto:x}:{contato:x})})).json();
if(r.token){k=r.token;t.placeholder='Escreva aqui'}else p('Você',x);p('Sistema',r.resposta)}</script>'''


class Web(BaseHTTPRequestHandler):
    def manda(self, status, corpo, tipo='text/html; charset=utf-8', **cab):
        self.send_response(status)
        for k, v in {'Content-Type': tipo, **cab}.items():
            self.send_header(k.replace('_', '-'), v)
        self.end_headers()
        self.wfile.write(corpo.encode())

    def do_GET(self):
        if self.path != '/painel':
            return self.manda(200, PAGINA) if self.path == '/' else self.manda(404, 'Não existe')
        certo = 'Basic ' + base64.b64encode(('fisio:' + SENHA).encode()).decode()
        if not hmac.compare_digest(self.headers.get('Authorization', ''), certo):
            return self.manda(401, 'Senha', WWW_Authenticate='Basic realm="painel"')
        db, h = c.abrir(), '<!doctype html><meta charset="utf-8"><h1>Painel</h1>'
        for p in db.execute('SELECT * FROM pessoas'):
            dores = [str(d['nota']) for d in db.execute('SELECT nota FROM dores WHERE pessoa=?', (p['id'],))]
            al = [a['texto'] for a in db.execute('SELECT texto FROM alertas WHERE pessoa=?', (p['id'],))]
            h += f"<h2>{html.escape(p['contato'])}</h2><p>Dor: {' → '.join(dores) or 'sem nota'}</p><p>Alertas: {html.escape('; '.join(al)) or 'nenhum'}</p>"
        db.close()
        self.manda(200, h)

    def do_POST(self):
        b = json.loads(self.rfile.read(min(int(self.headers.get('Content-Length', 0)), 5000)))
        db = c.abrir()
        try:
            with db:
                r = {'resposta': c.responder(db, b['token'], str(b['texto'])[:1000])} if 'token' in b else {'token': c.cadastrar(db, str(b['contato'])[:200]), 'resposta': 'Onde dói?'}
            self.manda(200, json.dumps(r), 'application/json')
        except (PermissionError, KeyError):
            self.manda(401, '{"resposta":"Entre de novo."}', 'application/json')
        finally:
            db.close()

    def log_message(self, *a):
        pass


print('http://localhost:8791/ e http://localhost:8791/painel (usuário fisio)', flush=True)
HTTPServer(('127.0.0.1', 8791), Web).serve_forever()
```

```bash
SENHA_PAINEL='troque-esta-senha' python3 servidor.py
```

Confira: abra `http://localhost:8791/`, digite um e-mail de mentira, escreva "dói o joelho", "não", "4". Depois abra
`/painel` (usuário `fisio`) → aparece o e-mail e `Dor: 4`.

### Passo 5: desenhar o movimento 🤖

No kit completo, cada exercício é uma lista de poses (quadril, ombro, mãos, pés) e o programa `desenho/motor.js` faz o SVG
animado. Copie a pasta `desenho/` e `biblioteca/` do [repositório](https://github.com/linnoff88-dev/arckhe-onde-doi-clinica) e rode:

```bash
node desenho/gerar.js biblioteca/exercicios.json /tmp/desenhos ponte
```

Confira: a saída termina com `1 exercícios desenhados em /tmp/desenhos`, e o arquivo `/tmp/desenhos/ponte-certo.svg` abre no navegador.

### Passo 6: levar a versão pequena até o kit completo 🤖

Cole no Claude Code ou no Codex, aberto na pasta `mini-clinica`:

```
Esta pasta tem uma versão pequena do Onde Dói Clínica. O kit completo está em https://github.com/linnoff88-dev/arckhe-onde-doi-clinica.
Leia os dois. Traga para cá, uma peça por vez e com teste em cada uma, nesta ordem: 1) aceite do aviso de dados de saúde e
código de volta (pessoas.py); 2) as palavras de alerta com negação ("não tenho febre" não conta), lendo regras.json;
3) a biblioteca com o portão único: só sai exercício com fonte e aprovado, e a aprovação cai se o exercício mudar;
4) o painel com fila, plano, resposta e conduta no alerta; 5) e-mail, Telegram e WhatsApp desligados por padrão, testados
com servidor falso. Não invente indicação clínica, não use dado real, não chame API nem publique nada. Pare e me mostre os
testes passando antes de cada peça nova.
```

Confira: `python3 -m unittest discover -s tests` no kit completo → `Ran 52 tests` e `OK`

## 5. Agendamento e acompanhamento

- **Site no ar o tempo todo:** no kit completo, `docker compose up -d --build`; ver com `docker compose ps`; parar com `docker compose down`.
- **E-mail (só com o canal ligado):** agende `./clinica email` a cada 5 minutos no cron.
- **Cópia de segurança:** agende `./clinica backup /pasta/protegida/clinica-$(date +\%F).db` uma vez por dia.
- **Saber se está vivo:** `/api/saude` responde `{"ok": true}`.

## 6. Quando der errado

| Sinal | O que fazer |
|---|---|
| "Falta a senha do painel" | rode `./clinica senha` |
| "Exercícios em pausa por alerta" | abra a ficha, escreva a conduta e libere |
| Rascunho com músculo do lado errado do osso | troque o sinal de `lado` em `dentro.musculos` e desenhe de novo; aconteceu no nosso primeiro teste |
| "O exemplo veio incompleto" | a IA fugiu do formato; rode `gerar` de novo |
| "O claude parou com erro" | abra o Claude Code uma vez e confira se está com a sua conta |

## 7. Próximos passos

- Confirmar e-mail e telefone: [ROADMAP.md](ROADMAP.md).
- Outro uso (professor de educação física, terapeuta ocupacional): troque `biblioteca/regras.json` e os exercícios, com fonte, e refaça os testes.
