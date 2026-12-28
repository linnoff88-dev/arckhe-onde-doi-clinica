# Onde Dói Clínica

**🇧🇷 [Português](README.md) · 🇺🇸 [English](README.en.md) · 🇪🇸 [Español](README.es.md)**

## What it is

A chat website and a dashboard for physiotherapists to follow up with people in pain between one session and the next. The person
signs in with an email address or phone number, says where it hurts in their own words, goes through warning sign screening and receives
animated exercises: the right way, the common mistake and what happens inside the body. Later they come back and say how it went. The dashboard
shows pain over the days, the alerts, the question queue and the whole conversation. It does not diagnose. The system's screens are in Portuguese.

- **Demo (say where it hurts, see the examples, no sign-up):** https://linnoff88-dev.github.io/arckhe-onde-doi-clinica/app/
- **Sample dashboard, with fictional people:** https://linnoff88-dev.github.io/arckhe-onde-doi-clinica/app/painel/
- **Build from scratch:** [PLAYBOOK.en.md](PLAYBOOK.en.md) · **What is still missing:** [ROADMAP.en.md](ROADMAP.en.md) · **Where each exercise comes from:** [FONTES.md](FONTES.md) (in Portuguese)

GitHub Pages only shows ready-made pages. Sign-up, saved conversations and the real dashboard run on your computer or server.

## Ask your AI

```
Read the repository https://github.com/linnoff88-dev/arckhe-onde-doi-clinica (the README, FONTES.md and ROADMAP.en.md). I am a
physiotherapist. Explain to me in plain language what the system does, what it does not do and what I need to check
before using it with a patient. Do not install or change anything before I say yes.
```

## How much it costs

The guide, the demo and the kit are free. Using it on your computer has no usage fees. Creating new exercises uses the
Claude or ChatGPT subscription you already have. To open it to patients outside the clinic, you need a server:
check the price on the official website of whichever provider you choose.

- **🧠 AI:** optional. Creates an exercise (`./clinica gerar`) or a photo (`./clinica foto`). It uses up your plan's limit; API keys in the environment are removed before the AI is called.
- **⚙️ Program, no AI:** conversation, screening, animations and dashboard.
- **🔌 External service:** none is switched on by default. Email, Telegram and WhatsApp are optional, with your own accounts.

## What's in the kit

This kit helps you follow up with people in pain between one session and the next. For that, you get:

**The main pieces**

- **[Chat website](web/index.html)**: sign-up with email or phone, free conversation, screening and exercises.
- **[Physiotherapist dashboard](web/painel.js)**: alerts, queue, pain over time, plan, notes and replies, protected by a password.
- **[Library of 20 exercises](biblioteca/exercicios.json)**: 8 body regions, with three animations, GIF, photo, steps, dose and source.
- **[Exercise creator](clinica_app/gerar.py)**: asks Claude Code or Codex for a new example and saves it as a draft.
- **[Connections to email, Telegram and WhatsApp](clinica_app/canais.py)**: switched off by default.

**What comes with it**

- **[Demo](app/index.html)** and **[sample dashboard](app/painel/index.html)**: open in the browser, with no server.
- **[Fictional people](clinica_app/exemplo.py)**: fill the dashboard so you can get to know it.
- **[Sample draft made by AI](exemplos/rascunho-posterior-coxa.json)**: shows the format of an exercise.
- **[Sources](FONTES.md)** (in Portuguese), **[playbook](PLAYBOOK.en.md)**, **[next steps](ROADMAP.en.md)** and **[tests](tests)**.

## How it differs from its sister projects

| Project | Who it is for | How it works |
|---|---|---|
| [Onde Dói](https://github.com/linnoff88-dev/onde-doi) | the person on their own | says where it hurts and sees the movement; nothing is stored |
| [Onde Dói DR](https://github.com/linnoff88-dev/onde-doi-dr) | professional and patient, no server | the plan is sent by link and the patient sends back the report |
| [Atende Fisioterapia](https://github.com/linnoff88-dev/atende-fisioterapia) | the clinic | scheduling, sessions, confirmations and prescribed exercises |
| **Onde Dói Clínica** | physiotherapist and patient, with a server | the conversation about pain happens in the system and the record is automatic |

The catalogue and the drawing engine started in Onde Dói; the 4 exercises from NHS Royal Berkshire, the common mistake, the inside
view, the photos, the saved conversation and the dashboard are new.

---

## Technical installation

Requires Python 3.10 or newer, with no packages. Node 18 or newer is needed only to create exercises and for one of the tests.
Tested on Linux, with Python 3.12 and Node 24, on 27/12/2026.

```bash
git clone https://github.com/linnoff88-dev/arckhe-onde-doi-clinica && cd onde-doi-clinica
python3 -m unittest discover -s tests   # 52 testes
./clinica senha                         # cria a senha do painel (10 letras ou mais)
./clinica exemplo                       # opcional: pessoas fictícias no painel
./clinica abrir                         # site em http://localhost:8090/ e painel em /painel
```

With Docker: `docker compose run --rm clinica python3 clinica senha` and then `docker compose up -d --build`. The port opens only on `127.0.0.1`.

| Command | What it does |
|---|---|
| `./clinica biblioteca` | lists the exercises and the status of each one |
| `./clinica gerar "alongar atrás da coxa" --regiao joelho [--motor codex]` | asks the AI for an example; it becomes a draft |
| `./clinica foto <id>` | creates the photo for a draft using Codex (Codex runs without folder protection; requires ffmpeg) |
| `./clinica email` | reads new emails once, with the channel switched on |
| `./clinica backup copia.db` | copies the database while the system is running (the `dados/biblioteca` folder is copied separately) |

| File | What it is for |
|---|---|
| `clinica_app/conversa.py` | the conversation: pain → screening → score → exercises → how it went |
| `clinica_app/regras.py` and `biblioteca/regras.json` | regions, warning signs and texts; the demo reads the same JSON through `app/regras.js` |
| `clinica_app/biblioteca.py` | the single gate: an exercise only goes out if it has a source and is approved (or is from the seed set) |
| `clinica_app/pessoas.py` | sign-up, return code, merging and deleting records |
| `clinica_app/contato.py` | isolated point for contact validation (phase 2) |
| `clinica_app/painel.py`, `servidor.py`, `base.py` | dashboard, HTTP and SQLite database |
| `desenho/motor.js`, `gerar.js`, `gif.js` | turn the poses into animated SVG and GIF |
| `dados/` | database and drafts; kept out of Git |

**Opening it to outside patients:** put an https proxy (Caddy or Nginx) in front of port 8090, set `PUBLIC_URL`
in `.env` and configure the proxy to limit requests per address: behind it, the internal limit sees everyone as a single user.
Do not open port 8090 directly to the internet.

**Switching on a channel:** copy `.env.exemplo` to `.env`, fill in the lines for the channel and restart. Email needs a scheduled
task that runs `./clinica email`; Telegram and WhatsApp arrive by webhook. All three were tested **only with local simulation**.
For email, `EMAIL_AUTENTICADOR` is mandatory: a message without your provider's `dmarc=pass` does not go into any record, stays
unread in the inbox and becomes a notice on the dashboard. This checks the domain, not the person who wrote it; and nothing has been tested with a real mailbox. Email and Telegram send the photo and the GIF; WhatsApp sends the photo with the steps.

**Tests:** screening in every region and at any stage, drafts blocked on all channels, history that does not open with the
contact alone, dashboard password, email with photo and GIF, simulated Telegram and WhatsApp, and the demo reading the sentence the same way the server does.
In the browser: `node tests/navegador.mjs` (requires Playwright) goes through the whole path and closes the server at the end.

## The process, from start to finish

1. 🧠 Install, create the password and check the library on the dashboard, taking out of use whatever you do not want. `./clinica senha` · `./clinica abrir`
2. ⚙️ The person signs up at `/`, accepts the notice and keeps the code.
3. ⚙️ They describe the pain; the system runs the screening. A warning sign pauses the exercises and goes to the top of the dashboard.
4. ⚙️ With no alert, it asks for the pain level from 0 to 10 and sends two approved exercises.
5. ⚙️ The person comes back and says how it went; the score goes into the chart.
6. 🧠 The physiotherapist looks at `/painel`: resolves alerts, answers the queue, adjusts the plan.
7. 🤖 Missing an exercise: `./clinica gerar "…" --regiao …` → draft.
8. 🧠 Read the source, watch the animations and approve it on the dashboard. Only then does it reach the patient.
9. ⚙️ Keep a copy: `./clinica backup copia.db`.

For those working on the code: changed a pose → `node desenho/gerar.js` and `node desenho/gif.js`; changed a rule or an example → `python3 ferramentas/exporta-exemplo.py`; then run the tests, commit and push (Pages publishes on its own).

## Known issues (open)

The review on 27/12/2026 rejected this version. **Do not use it with patients before these are fixed:**

- "Dor 9, hoje fiz 2" ("Pain 9, did 2 today"): the system asks for the score again but does not hold the exercises; if the person asks for another one, it is sent.
- "Não piorou ontem, mas hoje piorou" ("It didn't get worse yesterday, but it did today"): the first negation cancels the second part, the record is not paused and an exercise may be sent.
- Email: with 50 rejected messages in the inbox, later ones are not read; and the "Já conferi" ("Checked") button also clears warnings that did not fit on the screen.
- Email: the system checks the sender's domain, not the person, and was never tested with a real mailbox. The channel ships turned off.

## Limitations

- No physiotherapist has reviewed the library, and no real patient has used the system so far.
- Clearing an alert makes the conversation redo the screening; whatever the physiotherapist sends from the dashboard goes out immediately.
- The screening looks for known words. A sentence written another way may slip through; that is why the list of signs is always shown.
- Email addresses and phone numbers are not confirmed ([phase 2](ROADMAP.en.md)). Someone who types another person's contact does not see that person's conversation.
- The alert appears on the dashboard; nobody gets a notification on their phone.
- The database is not encrypted. Protect the computer and the backup copy.
- Your profession's rules on remote care and record keeping apply just the same.

MIT licence.
