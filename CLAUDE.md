# NÚCLEO — App de gastos de Andrés

App personal de finanzas que reemplaza la hoja de Google Sheets "NÚCLEO — Finanzas 2026".
Una sola base de código: **página web para Chrome (PC) + app Android + app de escritorio (PWA instalada)**, que funciona **offline** y se **sincroniza** entre dispositivos.

---

## 📍 Estado actual (2026-12-01) — léelo primero

Si algo de este documento contradice al código, manda el código.

| Fase | Estado |
|---|---|
| 1 Dashboard | ✅ Aprobada. Paleta cambiada a **morado + amarillo** (ya no cian). |
| 2 Movimientos + IndexedDB | ✅ Hecha. |
| 3 Config | ✅ Hecha (saldos, metas con ★ del Dashboard, deudas, reset por partes). |
| 4 Notas | ✅ Hecha (`src/lib/formulas.ts`, parser propio, con tests). |
| 5 PWA | ✅ **Publicada**: https://andresdavidfloresmedina-sudo.github.io/nucleo/ — repo público `andresdavidfloresmedina-sudo/nucleo` (rama `main`). Cada push corre pruebas; publicar = Actions → "Pruebas y deploy" → Run workflow (`gh workflow run "Pruebas y deploy"`). **El repo es público: nada de datos reales ni personales aquí.** |
| 6 Sync Firebase | ✅ Conectado al proyecto `nucleo-b1e47` (config en `src/sync/config.ts`, reglas en `firestore.rules`, pegadas a mano en la consola). Falta que Andrés inicie sesión en PC y cel. |
| 7 Pruebas | ✅ `npm test` (Vitest): cálculos, fórmulas y motor de sync con dos "dispositivos" falsos (fake-indexeddb). |

**Comandos** (desde `nucleo/`; Node está en `C:\Program Files\nodejs`, puede no estar en el PATH de sesiones viejas):
`npm run dev` (servidor + IP para el celular) · `npm test` · `npm run lint` · `npm run build` · `npx vite preview` (probar la PWA/offline).

**Mapa del código:**
- `src/data/` — capa de datos. `db.ts` (Dexie, `crearBase()`; v2 añadió `notas` y `updatedAt` en `ajustes`), `index.ts` (hooks `useDatos`/`useResumen`/`useCeldas` y TODAS las escrituras), `calculos.ts`, `prueba.ts` (datos inventados; **solo se cargan en `npm run dev`**, la versión publicada arranca vacía).
- `src/sync/` — `motor.ts` (no sabe de Firebase: sube lo que cambió desde la última marca, baja con listeners, gana `updatedAt` mayor, evita ecos), `firebase.ts` (se carga con import dinámico solo si hay config), `index.ts` (sesión como store), `config.ts` (**null = sin sync**).
- `src/pantallas/` — Dashboard, Movimientos, Config, Notas. `src/components/CampoEsferas.tsx` = un solo canvas que dibuja los anillos alrededor de cada `[data-orb]`.
- Navegación: estado en `App.tsx` + `history` para que el botón "atrás" de Android regrese al Dashboard. **El Dashboard nunca se desmonta** (idea de Andrés): vive en `.capa-dash` (fija, debajo del encabezado; `--alto-encabezado` lo mide `Encabezado.tsx`) y solo se oculta (`activo`, `inert`); las demás pantallas van en `AnimatePresence`. Así sus anillos no se rearman y al volver aparecen junto con el texto.

**Ajustes pedidos por Andrés tras probar (2026-12-01):**
- Resumen, Notas y Config son "capas" **sin botón Volver** (lo pidió Andrés): volver a tocar su bolita de arriba o el "atrás" del celular regresan a la pantalla desde la que se abrieron (`anterior` e `irDesdeEncabezado` en `App.tsx`). La app siempre abre en Dashboard.
- El formulario de movimientos recuerda el último **tipo, método, meta y deuda** (`localStorage` `nucleo:ultimo-movimiento`); monto y descripción salen vacíos. Descripción **sin placeholder** (Andrés no quiere texto de ejemplo).
- Notas pensado para **no escribir fórmulas** (`src/lib/hoja.ts`, con tests): botones Sumar/Restar/Multiplicar/Dividir/Promedio → elegir celdas → tocar dónde va el resultado; ✥ arrastra para mover (actualiza referencias como Excel); ■ arrastra para continuar series (5, 10 → 15, 20; "Semana 1" → "Semana 2"; fórmulas se recorren); escribir `500-250` + Enter guarda `=500-250` y muestra 250; Deshacer (Ctrl+Z); "Varias" = selección múltiple en celular.

**Más ajustes (2026-12-01, noche):**
- Nombre: **"Núcleo"** (solo la N mayúscula) en el encabezado, la pestaña y el manifest.
- **Horizontal en celular** (`src/horizontal.css`, solo con `orientation: landscape` y altura ≤ 520px): riel izquierdo (Núcleo, saludo, Notas, Config), barra Dashboard/Movimientos en columna a la derecha y la X del Dashboard aplanada con las bolitas del mismo tamaño que parado. Manifest con `orientation: 'any'`.
- Ícono: fondo blanco, anillo de progreso con degradado morado → rosa → amarillo y punto morado al centro (`public/logo.svg`; se regenera con `npx pwa-assets-generator`).

**Notas de WhatsApp de Andrés (2026-12-19):**
- **Sync sin internet:** el motor no intenta subir si `navigator.onLine === false` (estado `sin-conexion`, escucha `online`/`offline`); los errores de red de `getRedirectResult` ya no sacan de la sesión (eso hacía que pareciera "desvinculada"). La sync funciona con cualquier internet (wifi o datos), **no** hace falta el mismo wifi.
- **Memoria del formulario** (`src/lib/memoriaMovimiento.ts`): cada elección (tipo, método, meta, deuda) se guarda al momento y por separado; cambiar el Tipo nunca toca el Método; editar un movimiento viejo no cambia la memoria. Es por dispositivo (localStorage).
- **Filtro por día** en Movimientos (`Calendario` con `etiqueta`/`texto`/`marcados`: los días con movimientos llevan puntito). No se guarda; mientras hay filtro no se guarda el scroll.
- **Saldo inicial de metas y deudas** (campo entre Nombre y Objetivo, 0 por defecto; `ahorradoPrevio` / `abonadoPrevio`): suma al avance pero NO sale de efectivo ni tarjeta; se puede bajar para "sacar" dinero de una meta. **Reset de movimientos** conserva lo ahorrado/abonado: `resetear` lo pasa a `Meta.ahorradoPrevio` / `Deuda.abonadoPrevio`, y `ahorradoEnMeta`/`abonadoEnDeuda` (`calculos.ts`) lo suman. Efectivo y tarjeta sí regresan a los saldos iniciales (decisión de Andrés).

**Ronda del 2026-12-19 (tarde):**
- Transición: el ➕ (portal) se desvanece con `useIsPresent`; salida 0.15 s y el Dashboard entra 0.1 s después (`src/lib/transiciones.ts`), anillos incluidos.
- **Colores: los ORIGINALES** (como al inicio del 2026-12-19). Andrés probó "50/50 medido", OKLCH (rosa/naranja) y disolvencia de dos colores, y pidió volver a lo de siempre: esferas con degradado RGB continuo morado `[168,85,247]` → amarillo `[250,204,21]` (`tono = (sin(...)+1)/2`); `.marca` `linear-gradient(90deg, var(--morado), var(--amarillo))`, "TOTAL" `#c084fc → amarillo`, pestaña activa `rgba(124,58,237,.85) → rgba(250,204,21,.55)`, ➕ `#c084fc → amarillo` con el + oscuro. Lo nuevo (Resumen) usa ese mismo estilo. **No cambiar colores sin que él lo pida.** **Ajuste del 2026-12-19 noche (pedido por él):** morado más vivo `[176,92,255]` y el degradado de las esferas repartido con `REPARTO = 1.3` (`u^1.3`, en `CampoEsferas.tsx`) para que el desvanecido rosita quede justo a la mitad de cada anillo (medido ponderando por brillo: 50.2/49.8); pestaña activa viva `rgba(150,72,252,.95) → rgba(226,118,170,.92) 50% → rgba(250,204,21,.9)` con texto blanco (sin tonos grises). **Después (mismo día):** Andrés pidió **55/45 a favor del morado** para que a ojo se vea 50/50: esferas `REPARTO = 1.63` (medido 55/45 por brillo); "Núcleo" 65 %, "Andrés" 66 % (ahora con degradado), "TOTAL" 64.4 %, Resumen 63 %, ➕ 62.5 % (antes 29/71) como punto medio del degradado. "Núcleo" vuelve a `width: fit-content`. Saludo: días 4:00–11:59, tardes 12:00–19:29, noches 19:30–3:59 (`saludo` en `lib/formato.ts`, con pruebas).
- **Botones**: encendidos (degradado) SOLO las pestañas Dashboard/Movimientos y el ➕. Lupa, filtro, Resumen, Notas y Ajustes van "apagados" (estilo `.burbuja`). Movimientos: `HojaFiltros` (fecha, tipo, método, meta, deuda; nada de cantidades), lógica en `src/lib/filtros.ts`.
- Config: **Respaldo** (CSV para Excel, `.json` completo y cargarlo sin borrar nada; `src/lib/exportar.ts`). (La tarjeta "App en la PC" se quitó: en la PC se instala con el ícono de Chrome/Edge.)
- **Resumen del mes = su propia pantalla** (`src/pantallas/Resumen.tsx` + `src/resumen.css`), botón arriba a la izquierda de Notas y Ajustes; NO va dentro del Mini Excel. Esfera con su anillo ("Te quedó"), frase "de cada $100…", lista ganaste/gastaste/ahorraste/abonaste = te quedó, reparto en barra y datos. Andrés dijo que si queda mejor que el Dashboard, podríamos rehacer el Dashboard con ese estilo. `CampoEsferas`: cada anillo se apaga solo si su bloque está en `[inert]` o `[data-saliendo]` (ya no hay prop `activo`). En el celular parado cabe en **una sola pantalla** (`touch-action: none`, el dedo mueve las esferas); acostado puede hacer scroll (`pan-y`).
- Deslizar el dedo mueve las esferas: `touch-action: none` en `.capa-dash.es-activa` y en el Resumen. Bugs arreglados en `CampoEsferas`: la onda al tocar solo empuja anillos visibles (antes los del Dashboard oculto acumulaban velocidad y "salían volando" al volver) y, si un bloque se mueve (scroll), sus partículas se trasladan con él en el mismo cuadro (antes se quedaban atrás).
- **Sin APK (decisión de Andrés, 2026-12-19):** se usa solo la versión instalada desde Chrome (celular y PC). El APK TWA se quitó de GitHub porque al abrir mostraba una pantalla de verificación y el ícono cuadrado. La notificación de Chrome no se puede quitar desde el código: se silencia en Android (mantener presionada → ⚙️ → apagar esa categoría). Quedan fuera del repo `C:SERSNDRE
UCLEO-APK` Y LA FIRMA `C:SERSNDRE
UCLEO-FIRMA` POR SI ALGÚN DÍA SE RETOMA, Y EL REPO `ANDRESDAVIDFLORESMEDINA-SUDO.GITHUB.IO` (SOLO ASSETLINKS, INOFENSIVO).

- **Meta y Deuda del Dashboard** se tocan para abrir su hoja (`HojaMetas.tsx` / `HojaDeudas.tsx`); **sin** el texto "ver detalle" (a Andrés no le gusta).
- **Optimización (2026-12-19):** `useDatos` es UNA consulta en vivo compartida (`useSyncExternalStore`), `calcularResumen` hace una sola pasada por los movimientos, Movimientos/Config/Notas/Resumen se cargan aparte (`lazy`) y se precargan cuando la app está libre (`src/lib/libre.ts`), y Firebase se carga después de pintar.
- **Compilar fuera de OneDrive:** OneDrive "deshidrata" archivos de `node_modules` y Vite/Rolldown falla con `failed to resolve import "@fontsource-variable/..."`. Para probar, usar la copia `C:SERSNDRE
UCLEO-BUILD` (`SH SINCRONIZAR.SH` COPIA `SRC/` Y COMPILA). GITHUB COMPILA DESDE CERO Y NO TIENE EL PROBLEMA.

**TRAMPAS CONOCIDAS:**
- Rendimiento (medido con un celular simulado: Playwright + CPU 4–6× más lenta): las esferas se dibujan con **WebGL en una sola llamada** (`src/components/pintorEsferas.ts`, con respaldo a canvas 2D); 1000 `drawImage` por cuadro eran el cuello de botella. La aparición de los anillos la lleva `CampoEsferas` con su propio reloj (`activo` + `data-retraso` del Orbe): **no leas la opacidad del DOM**, Framer anima con WAAPI y el estilo en línea no cambia a medio camino (los anillos salían tarde). La lista de Movimientos usa `content-visibility: auto` por día (si no, se repinta entera al entrar/salir). `.fondo` y su `::after` van en capa propia. `Monto` cuenta escribiendo en el DOM. Nada de `filter: blur()` en salidas ni `layout` de Framer en la lista.
- En Chrome reciente `window.scrollTo()` devuelve una promesa: nunca la regreses desde un `useEffect` (usa llaves).
- El fondo de la página va en `<html>`, no en `<body>`, o tapa al canvas (z-index negativo).
- Toda escritura debe poner `updatedAt: Date.now()` y borrar = `deleted: true` (nunca borrar de verdad), o la sync no la verá.
- Datos de prueba con `updatedAt` fijo y viejo (`MARCA_PRUEBA`) para que cualquier dato real les gane.

---

## 👤 Cómo trabajar con Andrés

- Programa en Python y C++, usa VS Code. PC con Windows y celular Android.
- **Tono casual y amigable, en español.** Respuestas muy visuales: tablas, listas, secciones cortas, emojis con moderación. Nada de bloques densos de texto.
- **Human-in-the-loop:** si falta contexto o hay una decisión clave, **pregunta antes** (máx. 1–2 preguntas a la vez, con opciones).
- **Por fases:** termina UNA fase, enséñale cómo verla (servidor local + URL para el celular en la misma red), y **espera su aprobación** antes de seguir.
- Antes de entregar, revisa tu propio código (que compile, sin errores en consola, que se vea bien en celular y en PC).
- Nunca subas datos reales de dinero al repositorio.

---

## 🗺️ Fases y modelo recomendado

Andrés cambia el modelo con `/model` antes de cada fase.

| # | Fase | Modelo | Entregable |
|---|---|---|---|
| 1 | 🎨 Dashboard (rol: diseñador web) con datos de prueba | `opus` | Prototipo visual aprobado |
| 2 | 💸 Movimientos + capa de datos local (IndexedDB) + cálculos de saldos | `sonnet` | Ya guarda y calcula de verdad |
| 3 | ⚙️ Config: metas, deudas, saldos iniciales, reset | `sonnet` | Lógica completa |
| 4 | 📝 Notas (mini-Excel) | `sonnet` | Hoja simple con fórmulas |
| 5 | 📲 PWA offline instalable + deploy a GitHub Pages | `sonnet` | App instalable en Android y PC |
| 6 | 🔄 Sincronización con Firebase (login con Gmail) | `opus` | PC ↔ celular sincronizados |
| 7 | 🧪 Pruebas y ajustes chiquitos | `haiku` | Versión final |
| (opc.) | APK real (Capacitor) / .exe (Tauri) | `sonnet` | Solo si Andrés lo pide |

---

## 🛠️ Tecnología

| Pieza | Elección |
|---|---|
| Base | React + Vite + TypeScript |
| Animaciones | Canvas 2D para las microesferas (rendimiento) + Framer Motion para transiciones |
| Datos locales / offline | IndexedDB con Dexie. Toda la UI lee de una **capa de datos** (`src/data/`) para que la Fase 6 solo añada sincronización sin reescribir pantallas |
| PWA | `vite-plugin-pwa` (manifest, service worker, ícono, instalable) |
| Sync | Firebase Auth (Google) + Firestore, datos en `users/{uid}/...`, reglas que solo permiten al dueño |
| Hosting | GitHub Pages con GitHub Actions, repo `nucleo` (Andrés ya usa `gh` desde Claude Code) |

Sincronización (Fase 6): IndexedDB sigue siendo la fuente local; cada documento lleva `updatedAt` y `deleted` (borrado suave); gana la última escritura. Funciona offline y sube cambios al reconectar. Las claves de configuración de Firebase pueden ir en el código (son públicas); la seguridad está en las reglas.

---

## 📦 Modelo de datos

```ts
Movimiento { id, fecha, tipo: 'Ingreso'|'Gasto'|'Ahorro'|'Deuda',
             metodo: 'Efectivo'|'Tarjeta', monto, descripcion,
             metaId?, deudaId?, createdAt, updatedAt, deleted }
Meta       { id, nombre, objetivo, createdAt, updatedAt, deleted }
Deuda      { id, nombre, montoTotal, createdAt, updatedAt, deleted }
Config     { saldoInicialEfectivo, saldoInicialTarjeta, metaDashboardId }
```

**No hay categorías.** Solo los 4 tipos.

## 🧮 Cálculos

- **Efectivo** = saldo inicial efectivo + Ingresos(efectivo) − Gastos(efectivo) − Ahorros(efectivo) − Pagos de deuda(efectivo)
- **Tarjeta** = igual con método Tarjeta
- **Total disponible** = Efectivo + Tarjeta
- **Meta**: ahorrado = suma de Ahorros con ese `metaId`; falta = objetivo − ahorrado; progreso = ahorrado / objetivo
- **Deuda**: abonado = suma de pagos con ese `deudaId`; restante = montoTotal − abonado; progreso = abonado / montoTotal
- Los saldos iniciales **no** afectan metas ni deudas.
- Comprobación con la hoja original: tarjeta inicial 1250.5 − gasto 300 = 950.5; + efectivo 400 = 1350.5 ✅
- Si un gasto deja un saldo negativo: **avisar, no bloquear** (mostrar el número en rojo).
- Montos: **con `$` pero sin "MXN"**, separador de miles y 2 decimales (ej. `$1,350.50`). *(Confirmado por Andrés en la Fase 1.)*

---

## 🖥️ Pantallas

### Navegación
- Barra inferior: **Dashboard | Movimientos**.
- Arriba a la derecha, dos bolitas: **📝 Notas** y **⚙️ Config**.
- **Al abrir la app o el sitio siempre arranca en Dashboard.**
- **Movimientos recuerda dónde te quedaste** (posición de scroll) al volver a entrar, aunque se cierre la app (guardar en localStorage).
- Se quitaron: resumen semanal, categorías y "Cálculos a largo plazo".

### Dashboard (según el dibujo de Andrés)
```
                              [📝] [⚙️]
   ∘°○ Efectivo ○°∘            ∘°○ Tarjeta ○°∘
                ∘°○○  TOTAL  ○○°∘          ← esfera grande al centro
   ∘°○ Meta / Ahorro ○°∘       ∘°○ Deuda ○°∘
 ─────────────────────────────────────────
        [ Dashboard ]     [ Movimientos ]
```
- Saludo / nombre de Andrés y el nombre **NÚCLEO**.
- **Meta**: la meta elegida como "meta del dashboard" en Config → ahorrado, falta, anillo de progreso.
- **Deuda**: total restante y abonado; con varias deudas se muestra la suma y al tocar se ve cada una. **La Meta NO**: solo la elegida en Config, una sola. *(Confirmado por Andrés.)*
- Solo lo necesario, nada de relleno.

### Movimientos
- Formulario con **todo desplegable y personalizado** (nada de `<select>` nativos feos):
  - **Fecha**: calendario desplegable, empieza en hoy.
  - **Tipo**: Ingreso / Gasto / Ahorro / Deuda.
  - **Método**: Efectivo / Tarjeta.
  - **Monto** y **Descripción**.
- Flujos por tipo:
  - **Ingreso / Gasto**: nada más.
  - **Ahorro**: elegir a qué meta va. **Si solo hay una meta, saltar el paso.** Si no hay ninguna, invitar a crearla en Config. El dinero sale del método elegido.
  - **Deuda**: **solo sirve para pagar** (las deudas se crean en Config). Elegir cuál deuda; **si solo hay una, saltar el paso**. Si no hay, invitar a crearla en Config. El dinero sale del método elegido.
- Lista de movimientos **moderna y elegante, NADA parecida a Excel** (ej. timeline agrupado por día, tarjetas con color por tipo). Poder editar y borrar.
- Fondo con **esferas solo moradas** (sin amarillo).

### Config
- **Metas**: agregar, editar, quitar y elegir la **meta del dashboard**.
- **Deudas**: agregar (nombre + monto total), editar y quitar.
- **Saldos iniciales**: efectivo y tarjeta (sin necesidad de movimientos).
- **Reset**: resetear todo o elegir qué resetear (movimientos, metas, deudas, saldos, notas), siempre con confirmación.
- (Fase 6) Botón de iniciar sesión con Google / estado de sincronización.

### Notas — mini-Excel
- Cuadrícula simple (columnas A–J, filas 1–30, que se pueda ampliar).
- Fórmulas básicas: `=SUMA(A1:A5)`, `=PROMEDIO(...)`, `+ − * /`, paréntesis, referencias a celdas (`A1`) y rangos (`A1:A5`).
- Parser propio y seguro (**no usar `eval`**). Mostrar `#ERROR` si la fórmula está mal.
- Nada más loco que eso.

---

## 🎨 Diseño (rol: diseñador web)

- Moderno, oscuro y elegante. Paleta: **morado + amarillo** (antes era cian; Andrés lo cambió en la Fase 1) sobre fondo casi negro.
- Cada bloque del Dashboard va rodeado de **muchas microesferas formando un círculo**, **primero más grandes y luego más chicas**, todas a un espacio del texto.
- **Todo reacciona al mouse** de forma cool: las esferas se acercan, se dispersan, brillan o laten; hover en tarjetas y botones; transiciones suaves entre pantallas.
- En celular: reaccionan al toque (y opcionalmente a la inclinación).
- Muy interactivo pero **fluido**: 60 fps en su laptop y bien en un Android de gama media. Respetar `prefers-reduced-motion`.
- Que no parezca plantilla genérica: tipografía con personalidad y números grandes y claros.
