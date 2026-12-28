# Playbook: de la carpeta vacía al panel funcionando

Aquí construyes una versión pequeña de Onde Dói Clínica y entiendes cada pieza. Al final, un pedido ya listo lleva a la IA desde esa
versión hasta el kit completo. Las pantallas del sistema están en portugués.

## 1. Qué vas a construir

Un sitio de conversación que hace el triaje, envía el ejercicio aprobado y guarda todo, y un panel con contraseña. Funciona en tu
computadora, con Python puro y un archivo de base de datos.

```
persona ──► conversa.py ──► ¿señal de alerta? ──sí──► pausa + alerta ─────┐
               │                                                          ▼
               └─no─► nota del dolor ─► ejercicio APROBADO ─► guardado ─► panel (contraseña)
                                             ▲
             IA crea borrador ─► profesional revisa y aprueba
```

## 2. Antes de empezar

- **Necesitas:** Python 3.10 o más nuevo y una terminal. No hay que instalar nada más.
- **Costo:** cero. La IA es opcional y usa tu suscripción.
- **Probado en:** Linux, Python 3.12, el 27/12/2026, siguiendo este archivo en una carpeta vacía.
- **Quién lo hace:** 🧠 tú · ⚙️ programa · 🤖 Claude Code o Codex.

## 3. La carpeta al final

```
mini-clinica/
├── regras.json     regiones, señales de alerta y ejercicios con fuente y estado
├── conversa.py     la conversación y la base de datos
├── servidor.py     el sitio, el panel y la contraseña
└── teste.py        lo que no se puede romper
```

## 4. Pasos

### Paso 1: crear la carpeta y las reglas 🧠

Las reglas quedan fuera del código, para que el profesional pueda leerlas y corregirlas. Un ejercicio sin `"aprovado": true` nunca sale.

```bash
mkdir -p mini-clinica && cd mini-clinica
```

Archivo `regras.json`:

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

Verifica: `python3 -c "import json;print(len(json.load(open('regras.json'))['exercicios']))"` → `3`

### Paso 2: escribir la conversación y el registro 🧠

Cada mensaje pasa primero por las señales de alerta, en cualquier etapa. La ficha guarda en qué punto está la conversación.

Archivo `conversa.py`:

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

Verifica: `python3 -c "import conversa as c;d=c.abrir(':memory:');t=c.cadastrar(d,'a@b.c');print(c.responder(d,t,'dói o joelho').splitlines()[0])"` → `Você tem algum destes sinais?` (¿Tienes alguna de estas señales?)

### Paso 3: probar lo que no se puede romper ⚙️

Archivo `teste.py`:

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

Verifica: `python3 teste.py` → `Ran 4 tests` y `OK`

### Paso 4: abrir el sitio y el panel ⚙️

La contraseña viene del entorno y el servidor no arranca sin ella. Solo escucha en tu computadora.

Archivo `servidor.py`:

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

Verifica: abre `http://localhost:8791/`, ingresa un correo falso y escribe "dói o joelho" (me duele la rodilla), "não" (no), "4". Después abre
`/painel` (usuario `fisio`) → aparecen el correo y `Dor: 4` (Dolor: 4).

### Paso 5: dibujar el movimiento 🤖

En el kit completo, cada ejercicio es una lista de poses (cadera, hombro, manos, pies) y el programa `desenho/motor.js` genera el SVG
animado. Copia las carpetas `desenho/` y `biblioteca/` del [repositorio](https://github.com/linnoff88-dev/arckhe-onde-doi-clinica) y ejecuta:

```bash
node desenho/gerar.js biblioteca/exercicios.json /tmp/desenhos ponte
```

Verifica: la salida termina con `1 exercícios desenhados em /tmp/desenhos` (1 ejercicio dibujado en /tmp/desenhos), y el archivo `/tmp/desenhos/ponte-certo.svg` se abre en el navegador.

### Paso 6: llevar la versión pequeña hasta el kit completo 🤖

Pega esto en Claude Code o en Codex, abierto en la carpeta `mini-clinica`:

```
Esta carpeta tiene una versión pequeña de Onde Dói Clínica. El kit completo está en https://github.com/linnoff88-dev/arckhe-onde-doi-clinica.
Lee los dos. Trae aquí, una pieza a la vez y con una prueba en cada una, en este orden: 1) aceptación del aviso de datos de salud y
código de regreso (pessoas.py); 2) las palabras de alerta con negación ("não tenho febre", es decir, "no tengo fiebre", no cuenta), leyendo regras.json;
3) la biblioteca con una única puerta de salida: solo sale un ejercicio con fuente y aprobado, y la aprobación se anula si el ejercicio cambia;
4) el panel con fila de espera, plan, respuesta y conducta ante la alerta; 5) correo, Telegram y WhatsApp desactivados por defecto, probados
con un servidor falso. No inventes indicaciones clínicas, no uses datos reales, no llames a ninguna API ni publiques nada. Detente y muéstrame las
pruebas pasando antes de cada pieza nueva.
```

Verifica: `python3 -m unittest discover -s tests` en el kit completo → `Ran 52 tests` y `OK`

## 5. Programación de tareas y seguimiento

- **Sitio en línea todo el tiempo:** en el kit completo, `docker compose up -d --build`; revísalo con `docker compose ps`; detenlo con `docker compose down`.
- **Correo (solo con el canal activado):** programa `./clinica email` cada 5 minutos en cron.
- **Copia de seguridad:** programa `./clinica backup /pasta/protegida/clinica-$(date +\%F).db` una vez al día.
- **Saber si está funcionando:** `/api/saude` responde `{"ok": true}`.

## 6. Cuando algo sale mal

| Señal | Qué hacer |
|---|---|
| "Falta a senha do painel" (Falta la contraseña del panel) | ejecuta `./clinica senha` |
| "Exercícios em pausa por alerta" (Ejercicios en pausa por alerta) | abre la ficha, escribe la conducta y libera |
| Borrador con un músculo del lado equivocado del hueso | cambia el signo de `lado` en `dentro.musculos` y dibuja de nuevo; pasó en nuestra primera prueba |
| "O exemplo veio incompleto" (El ejemplo llegó incompleto) | la IA se salió del formato; ejecuta `gerar` de nuevo |
| "O claude parou com erro" (Claude se detuvo con un error) | abre Claude Code una vez y verifica que esté con tu cuenta |

## 7. Próximos pasos

- Confirmar correo y teléfono: [ROADMAP.es.md](ROADMAP.es.md).
- Otro uso (profesor de educación física, terapeuta ocupacional): cambia `biblioteca/regras.json` y los ejercicios, con fuente, y vuelve a hacer las pruebas.
