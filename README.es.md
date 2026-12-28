# Onde Dói Clínica

**🇧🇷 [Português](README.md) · 🇺🇸 [English](README.en.md) · 🇪🇸 [Español](README.es.md)**

## Qué es

Un sitio de conversación y un panel para que el fisioterapeuta acompañe a quien tiene dolor entre una sesión y otra. La persona
entra con correo o teléfono, cuenta dónde le duele con sus propias palabras, pasa por el triaje de señales de alerta y recibe
ejercicios animados: la forma correcta, el error común y lo que pasa por dentro. Después vuelve y cuenta cómo le fue. El panel
muestra el dolor a lo largo de los días, las alertas, la fila de dudas y la conversación completa. No hace diagnósticos. Las pantallas del sistema están en portugués.

- **Demostración (di dónde duele, mira los ejemplos, sin registro):** https://linnoff88-dev.github.io/arckhe-onde-doi-clinica/app/
- **Panel de ejemplo, con personas ficticias:** https://linnoff88-dev.github.io/arckhe-onde-doi-clinica/app/painel/
- **Construir desde cero:** [PLAYBOOK.es.md](PLAYBOOK.es.md) · **Lo que falta:** [ROADMAP.es.md](ROADMAP.es.md) · **De dónde viene cada ejercicio:** [FONTES.md](FONTES.md) (en portugués)

GitHub Pages solo muestra páginas ya listas. El registro, la conversación guardada y el panel real funcionan en tu computadora o servidor.

## Pídeselo a tu IA

```
Lee el repositorio https://github.com/linnoff88-dev/arckhe-onde-doi-clinica (el README.es.md, el FONTES.md, que está en portugués, y el ROADMAP.es.md). Soy
fisioterapeuta. Explícame en lenguaje sencillo qué hace el sistema, qué no hace y qué necesito revisar
antes de usarlo con pacientes. No instales ni cambies nada antes de que yo diga que sí.
```

## Cuánto cuesta

La guía, la demostración y el kit son gratis. Usarlo en tu computadora no tiene cobro por uso. Crear ejercicios nuevos usa la
suscripción de Claude o de ChatGPT que ya tienes. Para abrirlo a pacientes fuera de la clínica, necesitas un servidor:
consulta el precio en el sitio oficial del proveedor que vayas a contratar.

- **🧠 IA:** opcional. Crea un ejercicio (`./clinica gerar`) o una foto (`./clinica foto`). Consume el límite de tu plan; las claves de API del entorno se retiran antes de llamar a la IA.
- **⚙️ Programa, sin IA:** conversación, triaje, animaciones y panel.
- **🔌 Servicio externo:** ninguno viene activado. Correo, Telegram y WhatsApp son opcionales, con tus propias cuentas.

## Qué incluye el kit

Este kit sirve para que acompañes a quien tiene dolor entre una sesión y otra. Para eso, recibes:

**Las piezas principales**

- **[Sitio de conversación](web/index.html)**: registro con correo o teléfono, conversación libre, triaje y ejercicios.
- **[Panel del fisioterapeuta](web/painel.js)**: alertas, fila, evolución del dolor, plan, anotaciones y respuesta, con contraseña.
- **[Biblioteca de 20 ejercicios](biblioteca/exercicios.json)**: 8 regiones del cuerpo, con tres animaciones, GIF, foto, pasos, dosis y fuente.
- **[Creador de ejercicios](clinica_app/gerar.py)**: pide un ejemplo nuevo a Claude Code o a Codex y lo guarda como borrador.
- **[Conexiones con correo, Telegram y WhatsApp](clinica_app/canais.py)**: desactivadas por defecto.

**Lo que viene incluido**

- **[Demostración](app/index.html)** y **[panel de ejemplo](app/painel/index.html)**: se abren en el navegador, sin servidor.
- **[Personas ficticias](clinica_app/exemplo.py)**: llenan el panel para que lo conozcas.
- **[Ejemplo de borrador hecho por la IA](exemplos/rascunho-posterior-coxa.json)**: muestra el formato de un ejercicio.
- **[Fuentes](FONTES.md)** (en portugués), **[playbook](PLAYBOOK.es.md)**, **[próximos pasos](ROADMAP.es.md)** y **[pruebas](tests)**.

## En qué se diferencia de los proyectos hermanos

| Proyecto | Para quién | Cómo funciona |
|---|---|---|
| [Onde Dói](https://github.com/linnoff88-dev/onde-doi) | la persona sola | dice dónde le duele y ve el movimiento; no se guarda nada |
| [Onde Dói DR](https://github.com/linnoff88-dev/onde-doi-dr) | profesional y paciente, sin servidor | el plan se envía por enlace y el paciente manda el informe |
| [Atende Fisioterapia](https://github.com/linnoff88-dev/atende-fisioterapia) | la clínica | agenda, sesiones, confirmaciones y ejercicios indicados |
| **Onde Dói Clínica** | fisioterapeuta y paciente, con servidor | la conversación sobre el dolor ocurre en el sistema y el registro es automático |

El catálogo y el motor de dibujo comenzaron en Onde Dói; los 4 ejercicios del NHS Royal Berkshire, el error común, la vista por
dentro, las fotos, la conversación guardada y el panel son nuevos.

---

## Instalación técnica

Necesita Python 3.10 o más reciente, sin ningún paquete. Node 18 o más reciente solo para crear ejercicios y para una de las pruebas.
Probado en Linux, con Python 3.12 y Node 24, el 27/12/2026.

```bash
git clone https://github.com/linnoff88-dev/arckhe-onde-doi-clinica && cd onde-doi-clinica
python3 -m unittest discover -s tests   # 52 testes
./clinica senha                         # cria a senha do painel (10 letras ou mais)
./clinica exemplo                       # opcional: pessoas fictícias no painel
./clinica abrir                         # site em http://localhost:8090/ e painel em /painel
```

Con Docker: `docker compose run --rm clinica python3 clinica senha` y después `docker compose up -d --build`. El puerto se abre solo en `127.0.0.1`.

| Comando | Qué hace |
|---|---|
| `./clinica biblioteca` | lista los ejercicios y el estado de cada uno |
| `./clinica gerar "alongar atrás da coxa" --regiao joelho [--motor codex]` | pide un ejemplo a la IA; queda como borrador |
| `./clinica foto <id>` | crea la foto de un borrador con Codex (Codex se ejecuta sin la protección de carpetas; necesita ffmpeg) |
| `./clinica email` | lee una vez los correos nuevos, con el canal activado |
| `./clinica backup copia.db` | copia la base de datos con el sistema en funcionamiento (la carpeta `dados/biblioteca` se copia aparte) |

| Archivo | Para qué sirve |
|---|---|
| `clinica_app/conversa.py` | la conversación: dolor → triaje → nota → ejercicios → cómo le fue |
| `clinica_app/regras.py` y `biblioteca/regras.json` | regiones, señales de alerta y textos; la demo lee el mismo JSON mediante `app/regras.js` |
| `clinica_app/biblioteca.py` | la única puerta de salida: solo sale un ejercicio con fuente y aprobado (o de la semilla) |
| `clinica_app/pessoas.py` | registro, código de regreso, unir y borrar fichas |
| `clinica_app/contato.py` | punto aislado de la validación de contacto (fase 2) |
| `clinica_app/painel.py`, `servidor.py`, `base.py` | panel, HTTP y base de datos SQLite |
| `desenho/motor.js`, `gerar.js`, `gif.js` | convierten las poses en SVG animado y GIF |
| `dados/` | base de datos y borradores; queda fuera de Git |

**Abrirlo a pacientes de fuera:** pon un proxy con https (Caddy o Nginx) delante del puerto 8090, define `PUBLIC_URL`
en el `.env` y configura en el proxy un límite de solicitudes por dirección: detrás de él, el límite interno ve a todo el mundo como uno solo.
No abras el puerto 8090 directamente a internet.

**Activar un canal:** copia `.env.exemplo` a `.env`, completa las líneas del canal y reinicia. El correo necesita una tarea
programada que ejecute `./clinica email`; Telegram y WhatsApp llegan por webhook. Los tres se probaron **solo con simulación local**.
En el correo, `EMAIL_AUTENTICADOR` es obligatorio: un mensaje sin el `dmarc=pass` de tu proveedor no entra en ninguna ficha, queda sin
leer en la bandeja y genera un aviso en el panel. Esto verifica el dominio, no a la persona que escribió; y nada se probó con una bandeja real. Por correo y Telegram se envían la foto y el GIF; por WhatsApp, la foto con los pasos.

**Pruebas:** triaje en todas las regiones y en cualquier etapa, borrador bloqueado en todos los canales, historial que no se abre solo con el
contacto, contraseña del panel, correo con foto y GIF, Telegram y WhatsApp simulados, y la demo interpretando la frase igual que el servidor.
En el navegador: `node tests/navegador.mjs` (necesita Playwright) hace el recorrido completo y cierra el servidor al final.

## El proceso, de principio a fin

1. 🧠 Instalar, crear la contraseña y revisar la biblioteca en el panel, retirando del uso lo que no quieras. `./clinica senha` · `./clinica abrir`
2. ⚙️ La persona se registra en `/`, acepta el aviso y guarda el código.
3. ⚙️ Cuenta su dolor; el sistema hace el triaje. Una señal de alerta pausa los ejercicios y pasa al principio del panel.
4. ⚙️ Sin alerta, pregunta el nivel de dolor de 0 a 10 y envía dos ejercicios aprobados.
5. ⚙️ La persona vuelve y cuenta cómo le fue; la nota entra en el gráfico.
6. 🧠 El fisioterapeuta revisa `/painel`: resuelve alertas, responde la fila y ajusta el plan.
7. 🤖 Si faltó un ejercicio: `./clinica gerar "…" --regiao …` → borrador.
8. 🧠 Leer la fuente, ver las animaciones y aprobar en el panel. Solo entonces llega al paciente.
9. ⚙️ Guardar una copia: `./clinica backup copia.db`.

Para quien modifica el código: si cambió una pose → `node desenho/gerar.js` y `node desenho/gif.js`; si cambió una regla o un ejemplo → `python3 ferramentas/exporta-exemplo.py`; después las pruebas, commit y push (Pages publica solo).

## Defectos conocidos (abiertos)

La revisión del 27/12/2026 rechazó esta versión. **No la uses con pacientes antes de corregirlos:**

- "Dor 9, hoje fiz 2" ("Dolor 9, hoy hice 2"): el sistema vuelve a preguntar el dolor, pero no retiene los ejercicios; si la persona pide otro, lo envía.
- "Não piorou ontem, mas hoje piorou" ("Ayer no empeoró, pero hoy sí"): la primera negación anula la segunda parte, la ficha no se pausa y puede salir un ejercicio.
- Correo: con 50 mensajes rechazados en el buzón, los siguientes no se leen; y el botón "Já conferi" ("Ya lo revisé") también cierra avisos que no cabían en la pantalla.
- Correo: el sistema verifica el dominio de quien envía, no a la persona, y nunca se probó con un buzón real. El canal viene apagado.

## Límites

- Ningún fisioterapeuta ha revisado la biblioteca, y ningún paciente real ha usado el sistema hasta ahora.
- Liberar una alerta hace que la conversación repita el triaje; lo que el fisioterapeuta envía desde el panel sale de inmediato.
- El triaje busca palabras conocidas. Una frase escrita de otra manera puede pasar; por eso la lista de señales se muestra siempre.
- El correo y el teléfono no se confirman ([fase 2](ROADMAP.es.md)). Quien escribe el contacto de otra persona no ve su conversación.
- La alerta aparece en el panel; nadie recibe un aviso en el celular.
- La base de datos no está cifrada. Protege la computadora y la copia de seguridad.
- Las normas de tu profesión sobre atención a distancia y registro se aplican de la misma forma.

Licencia MIT.
