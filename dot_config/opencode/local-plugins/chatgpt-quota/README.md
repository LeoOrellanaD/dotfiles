# Indicador de cuota ChatGPT para OpenCode V2

Muestra una fila fija debajo del cuadro de entrada. No añade comandos, herramientas
para el modelo ni mensajes al historial.

```text
ChatGPT Plus · 5 h: 18% libre ↻ 1 h 25 min · Semanal: 70% libre ↻ 5 d 19 h
```

Los números anteriores son un ejemplo. Se muestran los porcentajes **restantes**
y las ventanas que realmente publique OpenAI, sin estimar mensajes disponibles.
Verde: más del 25%; amarillo: hasta el 25%; rojo: hasta el 10%.

## Origen y privacidad

- Consulta la cuenta iniciada en **Codex CLI**, en el equipo donde corre el servidor
  de OpenCode. Puede ser distinta de la cuenta seleccionada como proveedor de OpenCode.
- Utiliza el protocolo oficial de `codex app-server` por stdio, sin abrir puertos.
- Solo ejecuta `initialize`, `account/read` y `account/rateLimits/read`.
- No lee, copia ni registra tokens, contraseñas o archivos de autenticación.
- Solo devuelve a la interfaz el plan, los porcentajes, las ventanas y los reinicios.
- No crea conversaciones ni invoca modelos. No consume mensajes del plan.
- No compra créditos, aplica reinicios gratuitos ni modifica la suscripción.
- Estas son cuotas de Codex asociadas a ChatGPT, no la facturación o todos los
  límites del chat web. Los reinicios de cuota no son fechas de renovación de Plus.

## Actualización y errores

Consulta cada 60 segundos y comparte caché en memoria entre ubicaciones del servidor.
Cada consulta tiene un límite de 12 segundos y cierra su proceso al terminar.
Al perder conexión conserva la última lectura con `sin actualizar`; nunca la
presenta como una lectura nueva. Un reinicio vencido aparece `por actualizar`,
sin asumir que volvió al 100%. Al cerrar sesión se borra la lectura anterior.

Si falta autenticación, inicia sesión desde una terminal con `codex login`.
El plugin nunca abre un inicio de sesión por su cuenta.

## Carga y comprobación

Se configura como directorio local en `plugins` de
`~/.config/opencode/opencode.json`. Una entrada carga las partes servidor y TUI.
Los cambios se recargan automáticamente; `/reload` permite forzar una recarga.

```sh
bun install --frozen-lockfile --ignore-scripts
bun run test
bun run typecheck
```

Documentación: [plugins V2](https://opencode.ai/v2/docs/build/plugins),
[TUI](https://opencode.ai/v2/docs/build/plugins/cli),
[RPC](https://opencode.ai/v2/docs/build/plugins/rpc) y
[cuenta y límites de Codex](https://developers.openai.com/codex/app-server/).
