# Onde Dói Clínica

[![Onde Dói Clínica — ARCKHÉ AI](capa/capa.png)](https://linnoff88-dev.github.io/arckhe-onde-doi-clinica/app/)

**🇧🇷 [Português](README.md) · 🇺🇸 [English](README.en.md) · 🇪🇸 [Español](README.es.md)**

## O que é

Um site de conversa e um painel para o fisioterapeuta acompanhar quem está com dor entre uma sessão e outra. A pessoa
entra com e-mail ou telefone, conta onde dói com as próprias palavras, passa pela triagem de sinais de alerta e recebe
exercícios animados: o jeito certo, o erro comum e o que acontece por dentro. Depois ela volta e conta como foi. O painel
mostra a dor ao longo dos dias, os alertas, a fila de dúvidas e a conversa inteira. Não faz diagnóstico.

- **Demonstração (diga a dor, veja os exemplos, sem cadastro):** https://linnoff88-dev.github.io/arckhe-onde-doi-clinica/app/
- **Painel de exemplo, com pessoas fictícias:** https://linnoff88-dev.github.io/arckhe-onde-doi-clinica/app/painel/
- **Construir do zero:** [PLAYBOOK.md](PLAYBOOK.md) · **O que falta:** [ROADMAP.md](ROADMAP.md) · **De onde vem cada exercício:** [FONTES.md](FONTES.md)

O GitHub Pages só mostra páginas prontas. Cadastro, conversa gravada e painel de verdade rodam no seu computador ou servidor.

## Peça para a sua IA

```
Leia o repositório https://github.com/linnoff88-dev/arckhe-onde-doi-clinica (o README, o FONTES.md e o ROADMAP.md). Sou
fisioterapeuta. Me explique em linguagem simples o que o sistema faz, o que ele não faz e o que eu preciso conferir
antes de usar com paciente. Não instale nem mude nada antes do meu sim.
```

## Quanto custa

O guia, a demonstração e o kit são grátis. Usar no seu computador não tem cobrança por uso. Criar exercícios novos usa a
assinatura do Claude ou do ChatGPT que você já tem. Para abrir a pacientes fora da clínica, você precisa de um servidor:
confira o preço no site oficial de quem for contratar.

- **🧠 IA:** opcional. Cria exercício (`./clinica gerar`) ou foto (`./clinica foto`). Gasta o limite do seu plano; as chaves de API do ambiente são retiradas antes de chamar a IA.
- **⚙️ Programa, sem IA:** conversa, triagem, animações e painel.
- **🔌 Serviço externo:** nenhum vem ligado. E-mail, Telegram e WhatsApp são opcionais, com as suas contas.

## O que vem no kit

Este kit serve para você acompanhar quem está com dor entre uma sessão e outra. Para isso, você recebe:

**As peças principais**

- **[Site de conversa](web/index.html)**: cadastro com e-mail ou telefone, conversa livre, triagem e exercícios.
- **[Painel do fisioterapeuta](web/painel.js)**: alertas, fila, evolução da dor, plano, anotações e resposta, com senha.
- **[Biblioteca de 20 exercícios](biblioteca/exercicios.json)**: 8 regiões do corpo, com três animações, GIF, foto, passos, dose e fonte.
- **[Criador de exercícios](clinica_app/gerar.py)**: pede um exemplo novo ao Claude Code ou ao Codex e guarda como rascunho.
- **[Ligações com e-mail, Telegram e WhatsApp](clinica_app/canais.py)**: desligadas por padrão.

**O que vem junto**

- **[Demonstração](app/index.html)** e **[painel de exemplo](app/painel/index.html)**: abrem no navegador, sem servidor.
- **[Pessoas fictícias](clinica_app/exemplo.py)**: enchem o painel para você conhecer.
- **[Exemplo de rascunho feito pela IA](exemplos/rascunho-posterior-coxa.json)**: mostra o formato de um exercício.
- **[Fontes](FONTES.md)**, **[playbook](PLAYBOOK.md)**, **[próximos passos](ROADMAP.md)** e **[testes](tests)**.

## Qual é a diferença para os projetos irmãos

| Projeto | Para quem | Como funciona |
|---|---|---|
| [Onde Dói](https://github.com/linnoff88-dev/arckhe-onde-doi) | a pessoa sozinha | diz o lugar da dor e vê o movimento; nada fica guardado |
| [Onde Dói DR](https://github.com/linnoff88-dev/arckhe-onde-doi-dr) | profissional e paciente, sem servidor | o plano vai por link e o paciente manda o relatório |
| [Atende Fisioterapia](https://github.com/linnoff88-dev/arckhe-atende-fisioterapia) | a clínica | agenda, sessões, confirmações e exercícios prescritos |
| **Onde Dói Clínica** | fisioterapeuta e paciente, com servidor | a conversa sobre a dor acontece no sistema e o registro é automático |

O catálogo e o motor de desenho começaram no Onde Dói; os 4 exercícios do NHS Royal Berkshire, o erro comum, a vista por
dentro, as fotos, a conversa gravada e o painel são novos.

---

## Instalação técnica

Precisa de Python 3.10 ou mais novo, sem nenhum pacote. Node 18 ou mais novo só para criar exercício e para um dos testes.
Testado em Linux, com Python 3.12 e Node 24, em 27/12/2026.

```bash
git clone https://github.com/linnoff88-dev/arckhe-onde-doi-clinica && cd onde-doi-clinica
python3 -m unittest discover -s tests   # 52 testes
./clinica senha                         # cria a senha do painel (10 letras ou mais)
./clinica exemplo                       # opcional: pessoas fictícias no painel
./clinica abrir                         # site em http://localhost:8090/ e painel em /painel
```

Com Docker: `docker compose run --rm clinica python3 clinica senha` e depois `docker compose up -d --build`. A porta abre só em `127.0.0.1`.

| Comando | O que faz |
|---|---|
| `./clinica biblioteca` | lista os exercícios e a situação de cada um |
| `./clinica gerar "alongar atrás da coxa" --regiao joelho [--motor codex]` | pede um exemplo à IA; vira rascunho |
| `./clinica foto <id>` | cria a foto de um rascunho pelo Codex (o Codex roda sem a proteção de pastas; precisa do ffmpeg) |
| `./clinica email` | lê uma vez os e-mails novos, com o canal ligado |
| `./clinica backup copia.db` | copia o banco com o sistema no ar (a pasta `dados/biblioteca` é copiada à parte) |

| Arquivo | Para que serve |
|---|---|
| `clinica_app/conversa.py` | a conversa: dor → triagem → nota → exercícios → como foi |
| `clinica_app/regras.py` e `biblioteca/regras.json` | regiões, sinais de alerta e textos; a demo lê o mesmo JSON por `app/regras.js` |
| `clinica_app/biblioteca.py` | o portão único: só sai exercício com fonte e aprovado (ou da semente) |
| `clinica_app/pessoas.py` | cadastro, código de volta, juntar e apagar ficha |
| `clinica_app/contato.py` | ponto isolado da validação de contato (fase 2) |
| `clinica_app/painel.py`, `servidor.py`, `base.py` | painel, HTTP e banco SQLite |
| `desenho/motor.js`, `gerar.js`, `gif.js` | transformam as poses em SVG animado e GIF |
| `dados/` | banco e rascunhos; fica fora do Git |

**Colocar para pacientes de fora:** ponha um proxy com https (Caddy ou Nginx) na frente da porta 8090, defina `PUBLIC_URL`
no `.env` e peça ao proxy um limite de pedidos por endereço: atrás dele, o limite interno enxerga todo mundo como um só.
Não abra a porta 8090 direto para a internet.

**Ligar um canal:** copie `.env.exemplo` para `.env`, preencha as linhas do canal e reinicie. O e-mail precisa de uma tarefa
agendada que rode `./clinica email`; Telegram e WhatsApp chegam por webhook. Os três foram testados **só com simulação local**.
No e-mail, `EMAIL_AUTENTICADOR` é obrigatório: mensagem sem o `dmarc=pass` do seu provedor não entra em ficha nenhuma, fica não
lida na caixa e vira aviso no painel. Isso confere o domínio, não a pessoa que escreveu; e nada foi testado com uma caixa real. No e-mail e no Telegram vão a foto e o GIF; no WhatsApp, a foto com os passos.

**Testes:** triagem em toda região e em qualquer etapa, rascunho barrado em todos os canais, histórico que não abre só com o
contato, senha do painel, e-mail com foto e GIF, Telegram e WhatsApp simulados, e a demo lendo a frase igual ao servidor.
No navegador: `node tests/navegador.mjs` (precisa do Playwright) faz o caminho inteiro e fecha o servidor no fim.

## O processo, do início ao fim

1. 🧠 Instalar, criar a senha e conferir a biblioteca no painel, tirando de uso o que não quiser. `./clinica senha` · `./clinica abrir`
2. ⚙️ A pessoa se cadastra em `/`, aceita o aviso e guarda o código.
3. ⚙️ Conta a dor; o sistema faz a triagem. Sinal de alerta pausa os exercícios e vai para o topo do painel.
4. ⚙️ Sem alerta, pergunta a dor de 0 a 10 e manda dois exercícios aprovados.
5. ⚙️ A pessoa volta e conta como foi; a nota entra no gráfico.
6. 🧠 O fisioterapeuta olha `/painel`: resolve alertas, responde a fila, ajusta o plano.
7. 🤖 Faltou exercício: `./clinica gerar "…" --regiao …` → rascunho.
8. 🧠 Ler a fonte, ver as animações e aprovar no painel. Só então chega ao paciente.
9. ⚙️ Guardar cópia: `./clinica backup copia.db`.

Para quem mexe no código: mudou pose → `node desenho/gerar.js` e `node desenho/gif.js`; mudou regra ou exemplo → `python3 ferramentas/exporta-exemplo.py`; depois os testes, commit e push (o Pages publica sozinho).

## Defeitos conhecidos (abertos)

A revisão de 27/12/2026 reprovou esta versão. **Não use com paciente antes de corrigir:**

- "Dor 9, hoje fiz 2": o sistema pergunta a dor de novo, mas não segura os exercícios; se a pessoa pedir "outro exercício", ele envia.
- "Não piorou ontem, mas hoje piorou": a negação da primeira parte anula a segunda, a ficha não pausa e o exercício pode sair.
- E-mail: com 50 mensagens recusadas na caixa, as seguintes não são lidas; e o botão "Já conferi" dá baixa também nos avisos que não couberam na tela.
- E-mail: o sistema confere o domínio de quem manda, não a pessoa, e nunca foi testado com uma caixa real. O canal vem desligado.

## Limites

- Nenhum fisioterapeuta revisou a biblioteca, e nenhum paciente real usou o sistema até agora.
- Liberar um alerta faz a conversa refazer a triagem; o que o fisioterapeuta manda pelo painel vai na hora.
- A triagem procura palavras conhecidas. Uma frase escrita de outro jeito pode passar; por isso a lista de sinais é sempre mostrada.
- O e-mail e o telefone não são confirmados ([fase 2](ROADMAP.md)). Quem digita o contato de outra pessoa não vê a conversa dela.
- O alerta aparece no painel; ninguém recebe aviso no celular.
- O banco não é cifrado. Proteja o computador e a cópia de segurança.
- As regras da sua profissão sobre atendimento a distância e registro valem do mesmo jeito.

Licença MIT.
