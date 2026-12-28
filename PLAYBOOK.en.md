# Playbook: from an empty folder to a working dashboard

Here you build a small version of Onde Dói Clínica and understand each part. At the end, a ready-made request takes the AI from this
version to the full kit. The system's screens are in Portuguese.

## 1. What you are going to build

A chat website that does the screening, sends the approved exercise and records everything, plus a password-protected dashboard. It runs on your
computer, with plain Python and a database file.

```
person ──► conversa.py ──► warning sign? ──yes──► pause + alert ──────┐
              │                                                       ▼
              └─no──► pain score ─► APPROVED exercise ─► saved ─► dashboard (password)
                                          ▲
             AI creates draft ─► professional checks and approves
```

## 2. Before you start

- **You need:** Python 3.10 or newer and a terminal. Nothing else to install.
- **Cost:** zero. AI is optional and uses your own subscription.
- **Tested on:** Linux, Python 3.12, on 27/12/2026, following this file in an empty folder.
- **Who does it:** 🧠 you · ⚙️ program · 🤖 Claude Code or Codex.

## 3. The folder at the end

```
mini-clinica/
├── regras.json     body regions, warning signs and exercises with source and status
├── conversa.py     the chat and the database
├── servidor.py     the website, the dashboard and the password
└── teste.py        what must not break
```

## 4. Steps

### Step 1: create the folder and the rules 🧠

The rules live outside the code, so that the professional can read and correct them. An exercise without `"aprovado": true` is never sent.

```bash
mkdir -p mini-clinica && cd mini-clinica
```

File `regras.json`:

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

Check: `python3 -c "import json;print(len(json.load(open('regras.json'))['exercicios']))"` → `3`

### Step 2: write the chat and the record keeping 🧠

Every message goes through the warning signs first, at any stage. The person's record keeps track of where the conversation is.

File `conversa.py`:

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

Check: `python3 -c "import conversa as c;d=c.abrir(':memory:');t=c.cadastrar(d,'a@b.c');print(c.responder(d,t,'dói o joelho').splitlines()[0])"` → `Você tem algum destes sinais?` (Do you have any of these signs?)

### Step 3: test what must not break ⚙️

File `teste.py`:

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

Check: `python3 teste.py` → `Ran 4 tests` and `OK`

### Step 4: open the website and the dashboard ⚙️

The password comes from the environment, and the server does not start without it. It listens only on your computer.

File `servidor.py`:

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

Check: open `http://localhost:8791/`, type a made-up email, then write "dói o joelho" (my knee hurts), "não" (no), "4". Then open
`/painel` (user `fisio`) → you see the email and `Dor: 4` (Pain: 4).

### Step 5: draw the movement 🤖

In the full kit, each exercise is a list of poses (hip, shoulder, hands, feet), and the program `desenho/motor.js` creates the animated
SVG. Copy the `desenho/` and `biblioteca/` folders from the [repository](https://github.com/linnoff88-dev/arckhe-onde-doi-clinica) and run:

```bash
node desenho/gerar.js biblioteca/exercicios.json /tmp/desenhos ponte
```

Check: the output ends with `1 exercícios desenhados em /tmp/desenhos` (1 exercises drawn in /tmp/desenhos), and the file `/tmp/desenhos/ponte-certo.svg` opens in the browser.

### Step 6: take the small version up to the full kit 🤖

Paste this into Claude Code or Codex, opened in the `mini-clinica` folder:

```
This folder has a small version of Onde Dói Clínica. The full kit is at https://github.com/linnoff88-dev/arckhe-onde-doi-clinica.
Read both. Bring over here, one part at a time and with a test for each, in this order: 1) acceptance of the health data notice and
return code (pessoas.py); 2) the warning words with negation ("não tenho febre", meaning "I don't have a fever", does not count), reading regras.json;
3) the library with a single gate: an exercise is only sent if it has a source and is approved, and the approval is dropped if the exercise changes;
4) the dashboard with queue, plan, reply and action to take on an alert; 5) email, Telegram and WhatsApp turned off by default, tested
with a fake server. Do not make up clinical indications, do not use real data, do not call APIs or publish anything. Stop and show me the
tests passing before each new part.
```

Check: `python3 -m unittest discover -s tests` in the full kit → `Ran 52 tests` and `OK`

## 5. Scheduling and monitoring

- **Website online all the time:** in the full kit, `docker compose up -d --build`; check it with `docker compose ps`; stop it with `docker compose down`.
- **Email (only with the channel turned on):** schedule `./clinica email` every 5 minutes in cron.
- **Backup:** schedule `./clinica backup /pasta/protegida/clinica-$(date +\%F).db` once a day.
- **Check that it is alive:** `/api/saude` responds `{"ok": true}`.

## 6. When things go wrong

| Sign | What to do |
|---|---|
| "Falta a senha do painel" (The dashboard password is missing) | run `./clinica senha` |
| "Exercícios em pausa por alerta" (Exercises paused due to an alert) | open the person's record, write down the action to take and release the exercises |
| Draft with a muscle on the wrong side of the bone | flip the sign of `lado` in `dentro.musculos` and draw it again; this happened in our first test |
| "O exemplo veio incompleto" (The example came back incomplete) | the AI strayed from the format; run `gerar` again |
| "O claude parou com erro" (Claude stopped with an error) | open Claude Code once and check that it is signed in to your account |

## 7. Next steps

- Confirm email and phone number: [ROADMAP.en.md](ROADMAP.en.md).
- Another use (physical education teacher, occupational therapist): replace `biblioteca/regras.json` and the exercises, with sources, and redo the tests.
