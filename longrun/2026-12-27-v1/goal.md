# Goal: v1 (onde-doi-clinica)

Pedido e travas: `~/projetos/output/arckhe-onde-doi-clinica/CONTINUAR.md`.

## Pronto quando (comando → saída esperada)
- `python3 -m unittest discover -s tests` → OK, cobrindo: cadastro por e-mail ou telefone; alerta bloqueia exercício;
  rascunho não chega ao paciente; histórico não abre só com e-mail de outro; painel exige senha.
- teste de ponta a ponta local (cadastro → dor → exercícios com imagem e animação → painel mostra) → passa.
- `~/projetos/wifi/scripts/pronto-para-revisar.py ~/projetos/onde-doi-clinica` → PRONTO.
- `revisor.sh --autor claude` → aprovado.
- `curl -sI https://linnoff88-dev.github.io/arckhe-onde-doi-clinica/guia/` → 200.
- push do portal no origin; tópico no Telegram com link.
