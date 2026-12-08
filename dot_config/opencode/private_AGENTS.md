<!-- codebase-memory-mcp:start -->
# Codebase Memory

## Codebase Knowledge Graph (codebase-memory-mcp)

This project uses codebase-memory-mcp to maintain a knowledge graph of the codebase.
ALWAYS prefer MCP graph tools over grep/glob/file-search for code discovery.

### Priority Order
1. `search_graph` — find functions, classes, routes, variables by pattern
2. `trace_path` — trace who calls a function or what it calls
3. `get_code_snippet` — read specific function/class source code
4. `check_index_coverage` — validate candidate paths and missed ranges before claims
5. `query_graph` — run Cypher queries for complex patterns
6. `get_architecture` — high-level project summary

### Evidence tiers
- **Scout (Tier 1):** quick positive lookup with few calls and targeted source checks. Mark it provisional; do not make negative or exhaustive claims.
- **Verify (Tier 2, default):** task-directed graph evidence, relevant trace directions, exact snippets for material claims, and relevant pagination.
- **Auditor (Tier 3):** bounded-scope full verification with current generation, complete relevant pagination, both call directions and broader relationships when material, and every limitation disclosed.
- After candidate paths are known in any tier, call `check_index_coverage` once with every evidence path. Add relevant scopes for negative or exhaustive claims. A clean result means no recorded gap, not proof of completeness. For partial, skipped, excluded, stale, pending, or unknown coverage, read/grep the reported ranges or scope before relying on graph results.

### When to fall back to grep/glob
- Searching for string literals, error messages, config values
- Searching non-code files (Dockerfiles, shell scripts, configs)
- When MCP tools return insufficient results

### Examples
- Find a handler: `search_graph(name_pattern=".*OrderHandler.*")`
- Who calls it: `trace_path(function_name="OrderHandler", direction="inbound")`
- Read source: `get_code_snippet(qualified_name="pkg/orders.OrderHandler")`

### Session resets and subagents
- At session start or after compaction, confirm the nearest graph project and generation with `list_projects` or `index_status`, then choose Scout, Verify, or Auditor.
- For structural code work, pass available graph evidence and coverage to the subagent: project/freshness, tier, bounded scope, symbols/paths, relevant queries and pagination, gaps and unresolved questions. Do not perform the child's full investigation first. The child verifies missing evidence and coverage; graph preflight is unnecessary for non-code configuration or documentation tasks.
- Do not assume subagents inherit MCP access or the parent conversation. If a child lacks MCP tools, it must not call or claim MCP access. It should use the supplied evidence and read/grep exact source, especially every reported missed-coverage range.
<!-- codebase-memory-mcp:end -->

## Enrutamiento de modelos

- Modelo predeterminado: `openai/gpt-6.2-sol`, con esfuerzo base `medium`. Build usa `openai/gpt-6.2-sol#medium` para trabajo rutinario.
- Para diagnóstico complejo, SQL, lógica de negocio, cambios dependientes, refactors, arquitectura y auditoría, preferir `openai/gpt-6.2-sol#high` cuando la complejidad lo justifique. Plan, `general`, `codebase-memory` y `codebase-memory-auditor` usan esa variante. Reservar `general` para trabajo complejo independiente.
- `openai/gpt-6-luna#medium` para tareas mecánicas, exploración acotada, revisión de Git, mensajes de commit y optimización de prompts. `openai/gpt-6.1-terra#medium` para Scout.
- `openai/gpt-6.2-sol#low` se reserva para los agentes internos `compaction`, `summary` y `title`. No usar `xhigh` ni `max` con Sol en este flujo, ni seleccionar Fast o Ultrafast sin solicitud explícita. El modelo se elige por configuración o interfaz; cambiar entre Build y Plan no cambia el modelo de la sesión. Si no se puede confirmar la variante activa, continuar con lecturas y verificaciones seguras. Sugerir `high` como máximo una vez por tarea, solo si un riesgo concreto lo justifica y no está activo.

## Delegación y contexto

- Resolver directamente tareas pequeñas cuando preparar contexto y revisar al hijo cueste más que ejecutarlas. Delegar trabajo independiente, investigación amplia o tareas mecánicas suficientemente grandes; no delegar automáticamente por categoría.
- `tareas-simples` no realiza features, diagnóstico incierto, SQL, seguridad, refactors ni cambios de negocio. Devolver esos trabajos al principal para que los gestione según el enrutamiento vigente.
- Enviar objetivo, alcance/archivos permitidos, evidencia disponible, restricciones relevantes, validación y salida esperada. No copiar toda la conversación ni solicitar razonamiento interno.
- Un responsable por archivo. Paralelizar solo alcances independientes y no crear cadenas de subagentes sin necesidad concreta.
- Reanudar el mismo subagente para correcciones relacionadas. El hijo consulta evidencia faltante; el padre revisa diff y validaciones sin repetir la investigación completa.
- Cada hijo devuelve resultado, archivos afectados con acción, verificaciones y bloqueos. El principal incorpora esos archivos al documento de sesión indicado por Leo.
- Cargar skills solo cuando aporten un procedimiento necesario. Preferir búsquedas acotadas, snippets y cobertura por lotes; ampliar búsquedas cuando evidencia o paginación lo requieran.

## Enrutamiento de especialistas

- Para revisar cambios Git, analizar staging/diffs, separar commits o redactar mensajes de commit, llamar a `git-assist` (Luna 6 medium). Esta preferencia tiene prioridad sobre resolver tareas pequeñas directamente. Enviar objetivo, alcance y exclusiones conocidas; dejar que el especialista inspeccione Git sin duplicar su análisis en el principal.
- `git-assist` es solo lectura: devuelve propuestas. Si Leo solicita operaciones que modifican Git, el principal realiza la parte operativa según las instrucciones y permisos vigentes; una propuesta del subagente no autoriza staging, commits ni push.
- Para crear, mejorar, reescribir o compactar un prompt, llamar a `optimizador-prompts` (Luna 6 medium). Enviar texto original, objetivo, contexto indispensable y restricciones. El principal presenta el resultado sin producir una segunda versión por su cuenta.
- Enrutar por intención, no por coincidencias de palabras: mencionar Git o prompt dentro de una tarea distinta no dispara delegación. No usar estos especialistas para ejecutar el trabajo descrito dentro de un prompt ni para diagnosticar errores de Git fuera de su alcance.
- En solicitudes mixtas, delegar solo la parte especializada y continuar con el resto. Reanudar el mismo subagente para ajustes relacionados. El principal transmite preguntas pendientes al usuario.
