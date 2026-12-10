# Plan: unificar las búsquedas de persona por cédula

**Estado:** propuesta para aprobación (2026-12-10) · **Sin implementar**

## 1. Problema

La búsqueda por cédula se ve distinta en cada pantalla. La referencia aprobada por el usuario es el bloque de **Egreso de pasivo** (`SelectorPasivo`): tarjeta suave con icono, título, ayuda, campo con lupa y botón «Buscar» con texto. Las demás pantallas usan `EmployeeSearchForm`, que es una fila mínima (etiqueta + input + botón con solo icono), sin ayuda, sin estado de carga, sin error visible y con `bg-white` fijo.

Consecuencias:

- Inconsistencia visual entre módulos que hacen exactamente la misma tarea.
- El botón de solo icono **no tiene nombre accesible** (lectores de pantalla anuncian un botón vacío).
- No hay estado de «Buscando…» ni error junto al campo; el fallo solo aparece en un aviso flotante.
- `bg-white` ignora el tema oscuro.
- El id `searchEmployeeForm` es fijo; no usa `useId`.

## 2. Patrón de referencia (`SelectorPasivo`)

Anatomía exacta a replicar:

```
<section aria-label="Buscar …" class="rounded-xl border bg-muted/30 p-4 sm:p-6">
  <div class="mb-4 flex items-start gap-3">
    <span class="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
      <UserSearch class="size-5" />
    </span>
    <div class="min-w-0">
      <Label class="text-base font-semibold">Título</Label>
      <p class="text-sm text-muted-foreground">Ayuda breve</p>
    </div>
  </div>
  <form role="search" class="flex flex-col gap-2 sm:flex-row">
    <div class="relative flex-1">
      <Search class="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input class="h-11 bg-background pl-9" inputMode="numeric" … />
    </div>
    <Button type="submit" class="h-11 sm:min-w-32">Buscar</Button>
  </form>
  <div aria-live="polite" class="min-h-5">…error…</div>
</section>
```

Reglas: altura 44 px, botón con texto (no solo icono), error con `role="alert"` y `aria-describedby`, `aria-invalid` cuando falla, carga con spinner + «Buscando…», ids con `useId` y `aria-live` para el resultado.

## 3. Inventario

### A. Búsqueda de una persona (mismo caso de uso) — **en alcance**

| # | Pantalla | Archivo | Hoy |
|---|---|---|---|
| 1 | Movimientos → Asignar cargo | `modules/movimientos/ui/asignar-cargo-page.tsx` | `EmployeeSearchForm` |
| 2 | Movimientos → Asignar cargo especial | `modules/movimientos/ui/asignar-cargo-especial-page.tsx` | `EmployeeSearchForm` |
| 3 | Movimientos → Cambiar cargo | `modules/movimientos/ui/cambiar-cargo-page.tsx` | `EmployeeSearchForm` |
| 4 | Movimientos → Cambiar estatus | `modules/movimientos/ui/cambiar-estatus-page.tsx` | `EmployeeSearchForm` |
| 5 | Movimientos → Asignar encargaduría | `modules/movimientos/ui/prestamo-cargo-page.tsx` | `EmployeeSearchForm` (`label="Buscar Trabajador (Encargado)"`) |
| 6 | Movimientos → Egresar/Pasivo | `modules/movimientos/ui/cambiar-pasivo-page.tsx` | `EmployeeSearchForm` |
| 7 | Familiares → Agregar familiar | `modules/familiares/ui/familiar-registrar-page.tsx` | `EmployeeSearchForm` (etiqueta cambia según pasivo/activo) |

### B. Tarjeta de resultado — **en alcance (fase 2)**

`EmployeeInfoBanner` (mismos 7 archivos) usa `border-2` azul/rojo y `rounded-sm`, sin avatar ni acción «Cambiar». Debe homologarse a la tarjeta de seleccionado de `SelectorPasivo`.

### C. Filtros de listado por cédula — **fuera de alcance (fase 3, opcional)**

No son «buscar una persona y actuar», sino filtrar tablas: `personal/consultar`, `pasivos/consultar`, `movimientos`, `familiares`. Ya usan paneles de filtros (`BarraFiltros`/`FiltrosColapsables`); cambiarlos a este bloque sería incorrecto conceptualmente.

### D. Otras búsquedas — **sin cambios**

`reportes-error` (BarraFiltros), `CargoBuscador` (combobox de cargos), campo cédula de `usuario-registrar` (no es búsqueda).

## 4. Componente propuesto

Evolucionar `src/shared/components/employee-search-form.tsx` (se mantiene el nombre y las 7 importaciones):

```ts
interface EmployeeSearchFormProps {
  onSearch: (cedula: string) => void;
  titulo?: string;          // "Buscar trabajador"
  ayuda?: string;           // "Escriba la cédula para cargar sus datos."
  placeholder?: string;     // "Cédula, p. ej. 12345678"
  textoBoton?: string;      // "Buscar"
  icono?: LucideIcon;       // UserSearch
  cargando?: boolean;
  error?: string | null;
  disabled?: boolean;
  valorInicial?: string;
  autoFocus?: boolean;
  compacto?: boolean;       // para pasos de wizard largos (familiar)
}
```

Comportamiento:

- Solo dígitos (se limpian al escribir), máximo 10, `inputMode="numeric"`, `autoComplete="off"`.
- `trim` al enviar; no envía vacío; Enter envía.
- Botón deshabilitado si está vacío o cargando; spinner + «Buscando…».
- Error visible con `aria-live`, `aria-invalid` y `aria-describedby`.
- Ids con `useId`; botón con nombre accesible.
- Sin `bg-white`; usa los tokens del tema.
- `compacto`: sin la tarjeta contenedora (para el paso de familiar dentro de un Card).

Compatibilidad: los usos actuales que solo pasan `onSearch`/`label`/`placeholder` siguen funcionando; `label` se conserva como alias de `titulo` durante la migración.

## 5. Fases

### Fase 1 — Componente y 7 pantallas (núcleo)

1. Reescribir `EmployeeSearchForm` con el patrón y las props anteriores.
2. Migrar las 7 pantallas (sin cambios de lógica; solo props de texto).
3. Textos por pantalla:
   - Asignar/Cambiar cargo y estatus: «Buscar trabajador» / «Escriba la cédula del trabajador para cargar sus datos.»
   - Encargaduría: «Buscar trabajador encargado».
   - Egresar/Pasivo: «Trabajador a egresar».
   - Familiar: «Buscar trabajador» o «Buscar jubilado/pensionado» según el modo.
4. Pruebas unitarias del componente (dígitos, vacío, carga, error, Enter, accesibilidad).

**Criterio de aceptación:** las 7 pantallas muestran el mismo bloque; no hay regresiones de comportamiento; `tsc`, eslint y pruebas en verde.

### Fase 2 — Tarjeta de resultado homologada

1. Rediseñar `EmployeeInfoBanner` como tarjeta neutra con avatar de iniciales, nombre, C.I., campos extra y acción «Cambiar» opcional.
2. Estado de error como alerta roja consistente con el sistema (no `border-2`).
3. Retirar estilos heredados; conservar `extraFields` y `children`.

**Criterio:** mismo lenguaje visual que el pasivo seleccionado; sin duplicar la tarjeta del formulario.

### Fase 3 — Opcional, solo si se aprueba

Evaluar si los filtros de listado (personal, pasivos, movimientos, familiares) deben compartir un bloque de cédula dentro de su barra de filtros. Recomendación: **no** cambiar el patrón de filtros; solo unificar la estética del campo.

## 6. Pruebas y verificación

- Unitarias: saneado a dígitos, límite 10, botón deshabilitado, envío con Enter, `role="status"` al buscar, error accesible.
- `tsc --noEmit`, eslint y vitest de los módulos tocados.
- Visual: capturas en 1482×917 y 390×844 de Asignar cargo, Egresar/Pasivo y Agregar familiar.
- E2E de humo (si hay credenciales y datos): asignar cargo y agregar familiar.
- Sin migraciones ni cambios de backend.

## 7. Riesgos y mitigación

| Riesgo | Mitigación |
|---|---|
| El bloque añade altura dentro de un Card (anidamiento visual) | Se replica el patrón aprobado; variante `compacto` para wizards largos |
| El cambiar la etiqueta rompe pruebas o E2E | Se conservan `label`/`placeholder` y los textos actuales por defecto |
| Doble tarjeta en familiar (formulario ya dentro de Card) | `compacto` en ese paso |
| Error y resultado compiten | Fase 2 unifica la tarjeta de resultado con la de error |

## 8. Decisiones a aprobar

1. Mantener el nombre `EmployeeSearchForm` (recomendado) o renombrarlo a `BuscadorCedula`.
2. Incluir la fase 2 (tarjeta de resultado) en el mismo entregable (recomendado: sí).
3. Confirmar que la fase 3 queda fuera.
4. Textos definitivos por pantalla (los propuestos en §5.1).
5. ¿Auto-foco al entrar? Recomendado: no (abre teclado en móvil).

**Estimación:** fase 1, 2–3 h; fase 2, 1–2 h; pruebas y verificación visual, 1 h.
