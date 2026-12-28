# Estado — atualizado 2026-12-27 23:50

## Funciona
- Kit completo: conversa, triagem, 20 exercícios (3 animações, GIF e foto), painel, gerador por IA (testado de verdade 1 vez), canais desligados, demo e painel de exemplo no Pages.
- 52 testes + 26 conferências no navegador passando. Docker testado. Playbook seguido numa pasta vazia.
- Guia PT/EN/ES montado e PRONTO na trava, mas reprovado: está na branch local `guia-pendente` e em `~/projetos/output/onde-doi-clinica-guia/retomar/guia`. Saiu da main. Ao aprovar: trazer de volta com `git checkout guia-pendente -- guia index.html` e repor banner e link nos READMEs.

## Falta
- Guia reprovado 3 vezes pelo revisor (5, 5, 5): parar e decidir com o Nei. Defeitos abertos: README, "Defeitos conhecidos".
- Depois de aprovado: push do guia, portal (`retomar/portal.py`), Telegram (post e capa prontos).

## Como retomar (comandos exatos)
```
cd ~/projetos/onde-doi-clinica && python3 -m unittest discover -s tests
python3 ~/projetos/wifi/scripts/revisor-nota.py pendentes --fluxo guia --item onde-doi-clinica
# material de retomada: ~/projetos/output/onde-doi-clinica-guia/retomar/ (corpo.py gera o corpo do guia; portal.py edita o portal)
# post: ~/projetos/output/posts-telegram/2026-12-28-onde-doi-clinica.md + capas/onde-doi-clinica.jpg (grupo ARCKHÉ AI.VIBE)
```
