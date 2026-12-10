# Auditoría del catálogo de tallas de GATH y su uso real en perfiles físicos

Auditoría de solo lectura sobre la base PostgreSQL `GATH` (localhost, usuario `postgres`) y sobre el código de `BACKEND/` y `NextJS/`, realizada el 2026-12-09. No se ejecutó ningún `INSERT`/`UPDATE`/`DELETE`/DDL. No se exponen nombres ni cédulas: solo IDs de `Employee` y valores de talla.

---

## Resumen ejecutivo

### Takeaway
El catálogo tiene **115 filas, 3 regiones y 4 prendas**, pero solo **2 perfiles físicos** existen en toda la base (ambos de empleados, ninguno de familiares): **8 filas de catálogo están referenciadas (7 %) y 107 no se usan nunca**. Hay **26 grupos de valores repetidos entre regiones (54 filas)**, **1 perfil mixto LATAM+US**, **0 tallas infantiles asignadas** y **0 referencias huérfanas o nulas**. El riesgo no es limpiar datos existentes (son 2 filas), sino el diseño: el mismo valor (`S`, `M`, `32`, `40`…) existe en varias regiones, casi ninguna pantalla muestra la región, y dos importadores resuelven la talla por valor ignorando la región.

### Cited Findings
- Catálogo: 115 filas; 3 regiones (`LATAM`, `US`, `EUR`); 4 prendas (`Camisa`, `Pantalón`, `Zapato`, `Chaqueta`). Distribución: LATAM 52, US 33, EUR 30. — Fuente: `psql GATH`, SQL-1 (abajo); [catalogos_soporte_models.py:141-192](BACKEND/apps/personal/infrastructure/models/catalogos_soporte_models.py).
- `perfil_fisico`: 2 filas, ambas con `empleadoId`; 0 con `familiarId`; 0 huérfanas; 0 nulas; 0 duplicadas por dueño. — Fuente: SQL-10 a SQL-12.
- Solo 8 filas de `Talla` se usan (129, 139, 150, 160, 172, 179, 213, 214), cada una exactamente una vez. 107 filas sin uso. — Fuente: SQL-9.
- 1 de los 2 perfiles es mixto: empleado `11888` combina US (camisa, pantalón, chaqueta) con LATAM (zapatos). El empleado `11887` es todo LATAM. — Fuente: SQL-6.
- Ninguna talla de zapato LATAM 16–30 está asignada (0 filas), y no existe ningún perfil de familiar. — Fuente: SQL-7 y SQL-12.
- El catálogo se creó/renombró fuera de este repo: el dump previo a la migración ya traía exactamente las mismas 115 filas (ids 128–242) y **0 perfiles físicos**. — [NUEVABD-GATH_pre-migracion_20260818_154845.sql:17619-17622, 20926-21042, 23407-23408](migrar/respaldos/NUEVABD-GATH_pre-migracion_20260818_154845.sql).

### Inferences
- El problema de "tallas de niños en adultos" **no está materializado en datos** hoy, pero el catálogo lo permite: LATAM ofrece 16–46 corridos y ninguna pantalla distingue infantiles de adultos.
- La corrección de datos es pequeña (2 perfiles, 8 referencias) y se puede hacer sin tocar IDs; el trabajo real es de catálogo/UX/validación para que no se vuelva a corromper.
- EUR no tiene ningún uso; US tiene 3 filas usadas; LATAM concentra 5 de 8. No hay evidencia de una política de región (nacionalidad, residencia o preferencia).

### Gaps
- No hay auditoría histórica: `audit_log`/`auditoria_log` no tienen eventos de tallas (SQL-15), así que no se puede saber quién/cuándo reconstruyó el catálogo.
- No se puede probar si los 3.043 IDs consumidos de `perfil_fisico` fueron borrados o solo reservados por secuencia (ver Q8).

---

## Metodología y SQL reproducible

### Takeaway
Todas las cifras provienen de consultas `SELECT` ejecutadas contra la base viva `GATH`; las citas de código apuntan a archivo y líneas del repositorio. Las consultas de abajo reproducen la auditoría completa.

### Cited Findings
- Invocación usada: `PGPASSWORD=JFB623 psql -h localhost -U postgres -d GATH -P pager=off`.
- No se usaron nombres ni cédulas; los listados de personas se limitan a `Employee.id`.
- Los archivos `research_notes/Tallas uniformes GATH/tallas_latam_venezuela.md`, `tallas_estados_unidos.md` y `tallas_union_europea.md` son notas hermanas de otros investigadores; se usan solo para contraste y se citan como tales.

### SQL exacto utilizado

```sql
-- SQL-1. Matriz región × prenda con IDs y valores
SELECT r.codigo AS region, tp.categoria AS prenda, count(*) AS n,
       string_agg(t.id||'='||t.valor, ', ' ORDER BY t.id) AS id_valor
FROM "Talla" t
JOIN "RegionTalla" r ON r.id = t.region_id
JOIN "TipoPrenda" tp ON tp.id = t.tipo_prenda_id
GROUP BY 1,2 ORDER BY 1,2;

-- SQL-2. Duplicados de valor entre regiones, por prenda
SELECT tp.categoria, t.valor, count(*) AS regiones,
       string_agg(r.codigo, ',' ORDER BY r.codigo) AS regiones_detalle
FROM "Talla" t
JOIN "TipoPrenda" tp ON tp.id = t.tipo_prenda_id
JOIN "RegionTalla" r ON r.id = t.region_id
GROUP BY 1,2 HAVING count(*) > 1
ORDER BY 1, count(*) DESC, 2;

-- SQL-3. Resumen de duplicados y etiquetas distintas
WITH g AS (
  SELECT tp.categoria, t.valor, count(*) c
  FROM "Talla" t JOIN "TipoPrenda" tp ON tp.id = t.tipo_prenda_id
  GROUP BY 1,2
)
SELECT count(*) FILTER (WHERE c > 1) AS grupos_duplicados,
       sum(c) FILTER (WHERE c > 1) AS filas_involucradas
FROM g;
SELECT tp.categoria, count(*) AS filas, count(DISTINCT t.valor) AS etiquetas
FROM "Talla" t JOIN "TipoPrenda" tp ON tp.id = t.tipo_prenda_id
GROUP BY 1 ORDER BY 1;

-- SQL-4. Duplicado normalizado dentro de la misma región+prenda (debe dar 0)
SELECT tp.categoria, r.codigo, lower(btrim(t.valor)) v, count(*)
FROM "Talla" t
JOIN "TipoPrenda" tp ON tp.id = t.tipo_prenda_id
JOIN "RegionTalla" r ON r.id = t.region_id
GROUP BY 1,2,3 HAVING count(*) > 1;

-- SQL-5. Uso por campo y región (todas las filas de perfil_fisico)
SELECT 'camisa' campo, r.codigo region, tp.categoria prenda, count(*) n
FROM perfil_fisico p
JOIN "Talla" t ON t.id = p."tallaCamisaId"
JOIN "RegionTalla" r ON r.id = t.region_id
JOIN "TipoPrenda" tp ON tp.id = t.tipo_prenda_id GROUP BY 1,2,3
UNION ALL
SELECT 'pantalon', r.codigo, tp.categoria, count(*)
FROM perfil_fisico p
JOIN "Talla" t ON t.id = p."tallaPantalonId"
JOIN "RegionTalla" r ON r.id = t.region_id
JOIN "TipoPrenda" tp ON tp.id = t.tipo_prenda_id GROUP BY 1,2,3
UNION ALL
SELECT 'zapatos', r.codigo, tp.categoria, count(*)
FROM perfil_fisico p
JOIN "Talla" t ON t.id = p."tallaZapatosId"
JOIN "RegionTalla" r ON r.id = t.region_id
JOIN "TipoPrenda" tp ON tp.id = t.tipo_prenda_id GROUP BY 1,2,3
UNION ALL
SELECT 'chaqueta', r.codigo, tp.categoria, count(*)
FROM perfil_fisico p
JOIN "Talla" t ON t.id = p."tallaChaquetaId"
JOIN "RegionTalla" r ON r.id = t.region_id
JOIN "TipoPrenda" tp ON tp.id = t.tipo_prenda_id GROUP BY 1,2,3
ORDER BY 1,2;

-- SQL-6. Perfiles mixtos y combinación de regiones
SELECT p.id, p."empleadoId", p."familiarId",
       string_agg(DISTINCT rc.codigo, '+' ORDER BY rc.codigo) AS regiones,
       count(DISTINCT rc.codigo) AS n_regiones
FROM perfil_fisico p
JOIN "Talla" tc ON tc.id = p."tallaCamisaId"
JOIN "Talla" tp2 ON tp2.id = p."tallaPantalonId"
JOIN "Talla" tz ON tz.id = p."tallaZapatosId"
JOIN "Talla" tq ON tq.id = p."tallaChaquetaId"
CROSS JOIN LATERAL (VALUES (tc.region_id),(tp2.region_id),(tz.region_id),(tq.region_id)) x(rid)
JOIN "RegionTalla" rc ON rc.id = x.rid
GROUP BY p.id, p."empleadoId", p."familiarId" ORDER BY p.id;

-- SQL-7. Tallas infantiles/juveniles LATAM (zapato 16–30) asignadas
SELECT p.id, p."empleadoId", p."familiarId", t.valor
FROM perfil_fisico p
JOIN "Talla" t ON t.id = p."tallaZapatosId"
JOIN "RegionTalla" r ON r.id = t.region_id
JOIN "TipoPrenda" tp ON tp.id = t.tipo_prenda_id
WHERE r.codigo = 'LATAM' AND tp.categoria = 'Zapato'
  AND t.valor ~ '^[0-9]+$' AND t.valor::int BETWEEN 16 AND 30;

-- SQL-8. Prenda del catálogo vs. campo del perfil (mismatch)
SELECT count(*) FILTER (WHERE tp.categoria  <> 'Camisa')   AS camisa_mismatch,
       count(*) FILTER (WHERE tp2.categoria <> 'Pantalón') AS pantalon_mismatch,
       count(*) FILTER (WHERE tz2.categoria <> 'Zapato')   AS zapato_mismatch,
       count(*) FILTER (WHERE tq2.categoria <> 'Chaqueta') AS chaqueta_mismatch
FROM perfil_fisico p
JOIN "Talla" tc  ON tc.id = p."tallaCamisaId"   JOIN "TipoPrenda" tp  ON tp.id = tc.tipo_prenda_id
JOIN "Talla" tpx ON tpx.id = p."tallaPantalonId" JOIN "TipoPrenda" tp2 ON tp2.id = tpx.tipo_prenda_id
JOIN "Talla" tz  ON tz.id = p."tallaZapatosId"   JOIN "TipoPrenda" tz2 ON tz2.id = tz.tipo_prenda_id
JOIN "Talla" tq  ON tq.id = p."tallaChaquetaId"  JOIN "TipoPrenda" tq2 ON tq2.id = tq.tipo_prenda_id;

-- SQL-9. Filas sin uso por región y prenda
WITH usados AS (
  SELECT "tallaCamisaId" id FROM perfil_fisico
  UNION SELECT "tallaPantalonId" FROM perfil_fisico
  UNION SELECT "tallaZapatosId" FROM perfil_fisico
  UNION SELECT "tallaChaquetaId" FROM perfil_fisico
)
SELECT r.codigo region, tp.categoria, count(*) total,
       count(*) FILTER (WHERE t.id IN (SELECT id FROM usados)) usados,
       count(*) FILTER (WHERE t.id NOT IN (SELECT id FROM usados)) sin_uso
FROM "Talla" t
JOIN "RegionTalla" r ON r.id = t.region_id
JOIN "TipoPrenda" tp ON tp.id = t.tipo_prenda_id
GROUP BY 1,2 ORDER BY 1,2;

-- SQL-10. Integridad de perfil_fisico y del catálogo
SELECT count(*) AS total,
       count(*) FILTER (WHERE e.id IS NULL) AS empleado_inexistente,
       count(*) FILTER (WHERE p."familiarId" IS NOT NULL AND f.id IS NULL) AS familiar_inexistente,
       count(*) FILTER (WHERE p."empleadoId" IS NULL AND p."familiarId" IS NULL) AS sin_duenio
FROM perfil_fisico p
LEFT JOIN "Employee" e ON e.id = p."empleadoId"
LEFT JOIN "RAC_employeefamily" f ON f.id = p."familiarId";
SELECT count(*) FILTER (WHERE r.id IS NULL) AS region_huerfana,
       count(*) FILTER (WHERE tp.id IS NULL) AS prenda_huerfana
FROM "Talla" t
LEFT JOIN "RegionTalla" r ON r.id = t.region_id
LEFT JOIN "TipoPrenda" tp ON tp.id = t.tipo_prenda_id;

-- SQL-11. Nulos y duplicados por dueño
SELECT count(*) FILTER (WHERE "tallaCamisaId"   IS NULL) camisa,
       count(*) FILTER (WHERE "tallaPantalonId" IS NULL) pantalon,
       count(*) FILTER (WHERE "tallaZapatosId"  IS NULL) zapatos,
       count(*) FILTER (WHERE "tallaChaquetaId" IS NULL) chaqueta
FROM perfil_fisico;
SELECT count(*) FROM (
  SELECT COALESCE("empleadoId"::text,'e')||':'||COALESCE("familiarId"::text,'') k
  FROM perfil_fisico GROUP BY 1 HAVING count(*) > 1
) s;

-- SQL-12. Cobertura de empleados/familiares
SELECT (SELECT count(*) FROM "Employee" e
        WHERE EXISTS (SELECT 1 FROM perfil_fisico p WHERE p."empleadoId" = e.id)) empleados_con_perfil,
       (SELECT count(*) FROM "RAC_employeefamily" f
        WHERE EXISTS (SELECT 1 FROM perfil_fisico p WHERE p."familiarId" = f.id)) familiares_con_perfil,
       (SELECT count(*) FROM "Employee") total_empleados,
       (SELECT count(*) FROM "RAC_employeefamily") total_familiares;

-- SQL-13. Restricciones de las tablas de tallas
SELECT conrelid::regclass tabla, conname, contype, confdeltype, pg_get_constraintdef(oid)
FROM pg_constraint
WHERE conrelid IN ('"Talla"'::regclass, 'perfil_fisico'::regclass,
                   '"RegionTalla"'::regclass, '"TipoPrenda"'::regclass)
ORDER BY 1,3;

-- SQL-14. Secuencias
SELECT last_value, is_called FROM perfil_fisico_id_seq;
SELECT last_value, is_called FROM "Talla_id_seq";
SELECT last_value, is_called FROM "RegionTalla_id_seq";
SELECT last_value, is_called FROM "TipoPrenda_id_seq";

-- SQL-15. Rastro de cambios en auditoría
SELECT entity, action, count(*)
FROM audit_log
WHERE entity ILIKE '%talla%' OR detail ILIKE '%talla%'
GROUP BY 1,2 ORDER BY 3 DESC;
SELECT modulo, accion, recurso_tipo, count(*)
FROM auditoria_log
WHERE recurso_tipo ILIKE '%talla%' OR modulo ILIKE '%catalog%'
GROUP BY 1,2,3 ORDER BY 4 DESC;

-- SQL-16. Cargas masivas almacenadas
SELECT count(*) FROM carga_masiva;
SELECT count(*) FROM carga_masiva_fila WHERE datos::text ILIKE '%talla%';

-- SQL-17. Propuestas de autogestión con campos de talla
SELECT seccion, accion, entidad_destino, campo, decision, count(*)
FROM autogestion_cambio_propuesto
GROUP BY 1,2,3,4,5 ORDER BY 1,4;
SELECT count(*) FROM autogestion_cambio_propuesto
WHERE campo ILIKE '%talla%'
   OR valor_propuesto::text ILIKE '%talla%'
   OR valor_anterior::text ILIKE '%talla%';
```

### Inferences
- Las cifras son reproducibles y no dependen de datos personales.
- La auditoría se apoya en la base viva; el dump de agosto se usa solo como evidencia histórica.

### Gaps
- No hubo acceso a la base legada (`NUEVABD-GATH`) más allá del dump; no se puede reconstruir el catálogo anterior a los ids 128.

---

## Q1. Matriz completa por región y prenda

### Takeaway
Hay 12 combinaciones región×prenda, todas pobladas: **115 filas**. Camisa y chaqueta comparten exactamente la misma matriz; pantalón usa numeración; zapato es la única prenda con tres escalas incompatibles (LATAM 16–46, US 5–13.5, EUR 35.5–46).

### Cited Findings

| Región | Prenda | Filas | Valores exactos |
|---|---|---:|---|
| EUR | Camisa | 7 | 44, 46, 48, 50, 52, 54, 56 |
| EUR | Chaqueta | 7 | 44, 46, 48, 50, 52, 54, 56 |
| EUR | Pantalón | 7 | 36, 38, 40.5, 42, 44, 46, 48 |
| EUR | Zapato | 9 | 35.5, 38.5, 40, 41, 42, 43, 44, 45, 46 |
| LATAM | Camisa | 7 | XS, S, M, L, XL, XXL, 3XL |
| LATAM | Chaqueta | 7 | XS, S, M, L, XL, XXL, 3XL |
| LATAM | Pantalón | 7 | 28, 30, 32, 34, 36, 38, 40 |
| LATAM | Zapato | 31 | 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46 |
| US | Camisa | 7 | XXS, XS, S, M, L, XL, XXL |
| US | Chaqueta | 7 | XXS, XS, S, M, L, XL, XXL |
| US | Pantalón | 7 | 28, 30, 32, 34, 36, 38, 40 |
| US | Zapato | 12 | 5, 6, 7, 8, 8.5, 9.5, 10, 10.5, 11, 12, 12.5, 13.5 |

- Totales por región: LATAM 52, US 33, EUR 30; total 115. Totales por prenda: Camisa 21, Pantalón 21, Zapato 52, Chaqueta 21. — Fuente: SQL-1.
- IDs exactos por bloque: LATAM camisa/chaqueta 128–134 / 149–155; US 135–141 / 156–162; EUR 142–148 / 163–169; pantalón LATAM 170–176, US 177–183, EUR 184–190; zapato LATAM 191–221, US 222–233, EUR 234–242. — Fuente: SQL-1.
- `RegionTalla` tiene exactamente 3 filas: `4=LATAM/Latinoamérica`, `5=US/Estados Unidos`, `6=EUR/Europa`; `TipoPrenda` tiene 4: `5=Camisa`, `6=Pantalón`, `7=Zapato`, `8=Chaqueta`. — Fuente: SQL-1 y `SELECT * FROM "RegionTalla"`, `"TipoPrenda"`.

### Inferences
- La "región" es **geografía de sistema de tallaje**, no edad ni género. No existe una región "niño/juvenil": los infantiles están embebidos en LATAM.
- Camisa y chaqueta usan la misma tabla de valores; por eso cualquier mejora debe aplicarse a ambas.
- El valor `40.5` de pantalón EUR es el único decimal de esa prenda y no sigue la progresión par 36, 38, 40, 42, 44, 46, 48 (posible error de captura; ver nota hermana de EUR, que lo señala como hipótesis, no como hecho).

### Gaps
- No hay metadatos que digan qué convención representa cada número (p. ej. si el pantalón EUR es cintura/2). La nota hermana `tallas_union_europea.md` lo infiere por ajuste numérico, no por documentación del sistema.

---

## Q2. Conteos exactos, regiones, prendas y duplicados

### Takeaway
No hay duplicados exactos dentro de una misma región+prenda (la base lo impide), pero **sí hay 26 valores repetidos entre regiones que afectan 54 filas**. El mismo texto (`S`, `M`, `32`, `40`…) puede identificar cuerpos distintos; esa es la raíz del problema.

### Cited Findings

| Prenda | Filas | Etiquetas distintas | Filas "sobrantes" si se muestra solo el valor | Grupos duplicados entre regiones | Filas involucradas |
|---|---:|---:|---:|---:|---:|
| Camisa | 21 | 15 | 6 | 6 | 12 |
| Chaqueta | 21 | 15 | 6 | 6 | 12 |
| Pantalón | 21 | 12 | 9 | 7 | 16 |
| Zapato | 52 | 45 | 7 | 7 | 14 |
| **Total** | **115** | **87** (suma por prenda, no distintas globales) | **28** | **26** | **54** |

- Duplicados exactos dentro de una misma región+prenda: **0**; duplicados normalizados (minúsculas/trim): **0**. La restricción `Talla_valor_tipo_prenda_id_region_id_6a1a7953_uniq UNIQUE (valor, tipo_prenda_id, region_id)` lo garantiza. — Fuente: SQL-3 y SQL-4 y `\d "Talla"`.
- Grupos repetidos, en detalle:
  - **Camisa y chaqueta** (idénticos): `XS`, `S`, `M`, `L`, `XL`, `XXL` en LATAM y US (6 grupos × 2 filas = 12 filas cada prenda).
  - **Pantalón**: `28`, `30`, `32`, `34`, `40` en LATAM y US; `36` y `38` en LATAM, US **y EUR** (7 grupos; 16 filas porque dos grupos son triples).
  - **Zapato**: `40`, `41`, `42`, `43`, `44`, `45`, `46` en LATAM y EUR (7 grupos, 14 filas).
- Valores sin duplicado entre regiones: camisa/chaqueta `XXS` (solo US) y `3XL` (solo LATAM); pantalón `40.5` y `42`–`48` (solo EUR; `40` sí se repite); zapato LATAM 16–39 y US 5–13.5 (salvo enteros 40–46), EUR 35.5 y 38.5.
- No hay espacios sobrantes, vacíos ni minúsculas en `valor`; hay 8 valores con decimal (`.5`), ninguno con coma. — Fuente: consulta adicional `count(*) FILTER (...)`.

### Inferences
- El modelo permite—y de hecho produce—etiquetas indistinguibles para cuerpos distintos. Un selector que muestre solo `valor` tiene 6 opciones repetidas en camisa, 6 en chaqueta, 9 en pantalón y 7 en zapato.
- El `UNIQUE` protege contra duplicar la misma terna, pero no contra la ambigüedad semántica entre regiones.
- `36` y `38` de pantalón son el caso más peligroso: existen en las tres regiones y además `36`/`38` también existen como talla de zapato LATAM; como el importador cachea solo por `valor`, la colisión cruza prendas.

### Gaps
- No hay una tabla de equivalencias físicas (cm/pulgadas) que permita decidir si `40` LATAM y `40` EUR son el mismo cuerpo (no lo son).

---

## Q3. Uso en `perfil_fisico`: empleados/familiares, por región y perfiles mixtos

### Takeaway
El uso real es **casi nulo**: 2 perfiles, ambos de empleados, **0 de familiares**. Los 2 tienen las cuatro tallas completas; uno es todo LATAM y el otro mezcla US con LATAM. Solo 8 filas del catálogo están referenciadas.

### Cited Findings
- `perfil_fisico`: 2 filas totales; 2 con `empleadoId`; 0 con `familiarId`; 0 sin dueño; 0 con ambos; 0 referencias inválidas. — Fuente: SQL-10 a SQL-12.
- Cobertura: **2 de 1.024 empleados** (0,20 %) y **0 de 2.538 familiares** (0 %). — Fuente: SQL-12.
- Uso por campo y región:

| Campo | Total | LATAM | US | EUR | Familiares |
|---|---:|---:|---:|---:|---:|
| Camisa | 2 | 1 | 1 | 0 | 0 |
| Pantalón | 2 | 1 | 1 | 0 | 0 |
| Zapatos | 2 | 2 | 0 | 0 | 0 |
| Chaqueta | 2 | 1 | 1 | 0 | 0 |

- Perfiles concretos (sin nombres ni cédulas):

| `perfil_fisico.id` | `empleadoId` | Camisa | Pantalón | Zapatos | Chaqueta | Regiones |
|---:|---:|---|---|---|---|---|
| 3044 | 11887 | LATAM `S` (129) | LATAM `32` (172) | LATAM `38` (213) | LATAM `S` (150) | LATAM (1) |
| 3045 | 11888 | US `L` (139) | US `32` (179) | LATAM `39` (214) | US `L` (160) | LATAM+US (2) |

- Filas de catálogo usadas: 129, 139, 150, 160, 172, 179, 213, 214; cada una con **una sola** referencia. `Talla` 213 y 214 son los dos únicos usos de zapato LATAM (38 y 39). — Fuente: SQL-9.
- Ningún campo apunta a una prenda distinta de la esperada (`camisa→Camisa`, etc.): 0 mismatch. — Fuente: SQL-8.
- Las 9 propuestas de autogestión almacenadas no incluyen ningún campo de talla (`campo ILIKE '%talla%'` = 0); no hay cambios pendientes que alteren el conteo. — Fuente: SQL-17.

### Inferences
- El perfil 3045 es el único caso mixto: camisa, pantalón y chaqueta de US, zapatos de LATAM. Parece una inconsistencia de captura; no hay ninguna regla documentada que permita mezclar regiones.
- Los IDs `11887`/`11888` están entre los últimos empleados creados (máximo actual `11896`); es plausible que sean registros de prueba o capturas manuales recientes, pero **no se puede afirmar**.
- Con 2 perfiles, cualquier cambio de catálogo afecta a un máximo de 8 referencias; el riesgo de la corrección es bajo.

### Gaps
- No hay `created_at`/`updated_at` en `perfil_fisico`, así que no se puede fechar la captura ni saber si fue wizard, autogestión o importación.
- No se puede saber la intención del usuario que mezcló US y LATAM (¿talla US real? ¿confusión de etiqueta?).

---

## Q4. Tallas infantiles/juveniles en registros de adultos

### Takeaway
**No hay ninguna talla infantil o juvenil asignada**: 0 perfiles usan zapato LATAM 16–30. Tampoco hay perfiles de familiares (donde sí sería legítimo). El riesgo es potencial: el catálogo ofrece 15 tallas 16–30 en la misma lista que las adultas y ninguna pantalla las separa.

### Cited Findings
- LATAM Zapato contiene exactamente 15 valores entre 16 y 30 (ids 191–205) y 16 valores entre 31 y 46 (ids 206–221). — Fuente: SQL-1.
- Asignaciones de zapato LATAM 16–30: **0 filas**. — Fuente: SQL-6.
- Perfiles de familiares: **0**. Por tanto, tampoco hay tallas infantiles asignadas a familiares. — Fuente: SQL-12.
- Los dos únicos zapatos asignados son LATAM 38 (id 213, empleado 11887) y LATAM 39 (id 214, empleado 11888), ambos adultos. — Fuente: SQL-9.
- No existe una `RegionTalla` "niño/juvenil"; las tallas infantiles están dentro de `LATAM` y se ofrecen a cualquier persona. — Fuente: `SELECT * FROM "RegionTalla"`.
- Todas las pantallas de captura listan el bloque LATAM completo (16–46) sin filtro de edad: registro (`paso-physical-profile.tsx:127-150`), edición (`form-physical-profile-update-dialog.tsx:154-165`), familiar (`familiar-perfil-fisico.tsx:95-123`), autogestión (`repo_catalogos_lectura_orm.py:68-72`), postulación (`catalogos_ventana2_orm.py:63-67`).
- **Contraste con nota hermana:** `tallas_latam_venezuela.md` concluye que "16–30 son infantiles" y que "16 es casi seguro un 36 truncado". La primera parte es consistente con la serie; la segunda **no está respaldada por la base**: el catálogo contiene 16…46 completos, incluido 36 (id 211), así que no hay truncamiento. — [tallas_latam_venezuela.md](tallas_latam_venezuela.md); SQL-1.

### Inferences
- Bajo numeración europea/continental (la que usa LATAM en la práctica), 16–30 son tallas infantiles/juveniles; 31–46 son adultas. Es una inferencia de dominio, no un dato codificado en GATH.
- El sistema no puede distinguir "zapato de niño" de "zapato de adulto" salvo por el número; si en el futuro se capturan familiares, un adulto podría elegir 20 sin que nada lo bloquee.
- La corrección no requiere borrar esas 15 filas (0 uso): basta separarlas/etiquetarlas o restringirlas por edad/rol.

### Gaps
- GATH no registra edad al momento de la talla ni relación talla-edad; no hay forma de validar automáticamente "infantil" sin una regla externa.
- La afirmación "16–30 son infantiles" depende de la convención de numeración; el sistema no la declara.

---

## Q5. Nulos, huérfanos y regiones sin uso

### Takeaway
No hay nulos ni huérfanos. **107 de 115 filas (93 %) no se usan nunca**; EUR está al 100 % sin uso (30 filas), US al 91 % (30/33) y LATAM al 90 % (47/52). No hay perfiles duplicados por dueño, pero tampoco una restricción que lo impida.

### Cited Findings

| Región | Filas | Usadas | Sin uso | % sin uso |
|---|---:|---:|---:|---:|
| EUR | 30 | 0 | 30 | 100 % |
| LATAM | 52 | 5 | 47 | 90,4 % |
| US | 33 | 3 | 30 | 90,9 % |
| **Total** | **115** | **8** | **107** | **93,0 %** |

- Filas sin uso por región+prenda: EUR 7/7/7/9; LATAM 6/6/6/29; US 6/6/6/12. — Fuente: SQL-9.
- En particular, **US Zapato: 0 de 12 usadas** y **LATAM Zapato 16–30: 0 de 15 usadas**.
- Nulos: 0 en los cuatro campos; pero el esquema los permite (`tallaCamisaId`, `tallaPantalonId`, `tallaZapatosId`, `tallaChaquetaId` son `bigint` nullable). — Fuente: SQL-11 y `\d perfil_fisico`.
- Huérfanos: 0 `Talla` sin región/prenda; 0 `perfil_fisico` con empleado/familiar inexistente; 0 filas sin dueño. — Fuente: SQL-10.
- Duplicados por dueño: 0; no existe `UNIQUE` sobre `empleadoId`/`familiarId` en `perfil_fisico`. — Fuente: SQL-11 y `\d perfil_fisico`.

### Inferences
- Que el 93 % del catálogo no se use no significa que sobre: el catálogo es una matriz de tallas posibles, no un registro de demanda. Pero sí confirma que no hay datos históricos que justifiquen conservar valores por "uso".
- EUR es candidato natural a archivarse o marcarse como inactivo si la dotación es Venezuela/US; hoy no hay evidencia de demanda EUR.
- La ausencia de `UNIQUE` por dueño es un riesgo latente: `_upsert_perfil_fisico` usa `update_or_create(empleado=...)` y lanzaría `MultipleObjectsReturned` si se duplicara la fila. — [repo_personal_orm.py:544-552](BACKEND/apps/personal/infrastructure/repositories/repo_personal_orm.py).

### Gaps
- "Sin uso" se midió solo contra `perfil_fisico`; si hay planes de dotación en hojas de cálculo externas, no están en la base.
- No hay una columna `activo` en `Talla`/`RegionTalla`, así que no se puede "desactivar" sin borrar o cambiar el valor.

---

## Q6. Almacenamiento de IDs y restricciones FK/PROTECT

### Takeaway
Cada talla se guarda como **un `bigint` nullable** en `perfil_fisico` que apunta a `Talla.id`. La FK de base es `NO ACTION` diferida, y Django declara `PROTECT`: **borrar una talla referenciada falla** (HTTP 409), borrar una no referenciada funciona, y **borrar región o prenda con tallas también falla**. Editar una talla (PUT) sí permite cambiar su valor/región/prenda sin romper la FK, lo que reescribe silenciosamente el significado histórico del perfil.

### Cited Findings
- Esquema: `perfil_fisico(id, empleadoId, familiarId, tallaCamisaId, tallaPantalonId, tallaZapatosId, tallaChaquetaId)`; los cuatro campos de talla son `bigint` nullable. — `\d perfil_fisico`.
- Modelos: `PerfilFisicoModel` declara las cuatro FK con `models.PROTECT` y `null=True, blank=True`; `TallaModel` declara `region` y `tipo_prenda` también con `PROTECT`. — [expediente_models.py:206-240](BACKEND/apps/personal/infrastructure/models/expediente_models.py); [catalogos_soporte_models.py:172-192](BACKEND/apps/personal/infrastructure/models/catalogos_soporte_models.py).
- Restricciones reales en PostgreSQL:
  - `Talla_valor_tipo_prenda_id_region_id_6a1a7953_uniq UNIQUE (valor, tipo_prenda_id, region_id)`.
  - `Talla_region_id_a1d9a78f_fk_RegionTalla_id` y `Talla_tipo_prenda_id_80937eef_fk_TipoPrenda_id`, ambas `DEFERRABLE INITIALLY DEFERRED`, `confdeltype = a` (**NO ACTION**, sin cascada).
  - `perfil_fisico_tallaCamisaId_3283d025_fk_Talla_id`, `...tallaPantalonId...`, `...tallaZapatosId...`, `...tallaChaquetaId...`, todas `NO ACTION` diferidas. — Fuente: SQL-13.
- Guardas de aplicación:
  - `eliminar_talla`: captura `IntegrityError/ProtectedError` y devuelve "No se puede eliminar la talla … porque está asociada al perfil físico de empleados." — [repo_catalogos_soporte_orm.py:259-266](BACKEND/apps/personal/infrastructure/repositories/repo_catalogos_soporte_orm.py).
  - `eliminar_region_talla`: bloquea si `Talla.objects.filter(region_id=id).exists()`. — [repo_catalogos_soporte_orm.py:290-299](BACKEND/apps/personal/infrastructure/repositories/repo_catalogos_soporte_orm.py).
  - `eliminar_tipo_prenda`: bloquea si hay tallas de esa prenda. — [repo_catalogos_soporte_orm.py:322-331](BACKEND/apps/personal/infrastructure/repositories/repo_catalogos_soporte_orm.py).
- Invalidación de caché: `post_save`/`post_delete` de `TallaModel`, `RegionTallaModel` y `TipoPrendaModel` invalidan la caché global de catálogos. — [signals_catalogos.py:23-25, 53-67](BACKEND/apps/personal/infrastructure/signals_catalogos.py).
- Edición: existe `PUT /api/v1/personal/catalogos/tallas/<id>/` (`TallaDetailView.put`) que actualiza `valor`, `region_id` y `tipo_prenda_id`; **no hay PATCH** implementado aunque el permiso lo contemple. — [catalogos_soporte_views.py:474-492](BACKEND/apps/personal/presentation/views/catalogos_soporte_views.py).
- Validación de prenda al escribir, asimétrica:
  - **Sí valida** autogestión: `lector_ficha_orm.py` comprueba que la talla corresponda al tipo de prenda del campo. — [lector_ficha_orm.py:209-217](BACKEND/apps/autogestion/infrastructure/repositories/lector_ficha_orm.py).
  - **Sí valida** postulación: `_errores_de_tallas` compara la prenda. — [catalogos_ventana2_orm.py:212-222](BACKEND/apps/postulacion/infrastructure/catalogos_ventana2_orm.py).
  - **No valida** el serializer de empleado: `tallaCamisa = PrimaryKeyRelatedField(queryset=TallaModel.objects.all())` acepta cualquier ID, incluido un zapato. — [empleado_escritura_serializers.py:179-188](BACKEND/apps/personal/infrastructure/serializers/empleado_escritura_serializers.py).
  - **No valida** el serializer de familiar: mismo patrón con `TallaModel.objects.all()`. — [familiares_serializers.py:132-143](BACKEND/apps/familiares/presentation/serializers/familiares_serializers.py).
  - **No valida** el repositorio de familiares: escribe los IDs tal cual. — [repo_familiares_orm.py:162-165](BACKEND/apps/familiares/infrastructure/repositories/repo_familiares_orm.py).

**Matriz de borrado**

| Operación | Resultado | Qué se rompe |
|---|---|---|
| Borrar `Talla` referenciada (las 8 usadas) | Falla: `ProtectedError` → 409 | Nada; el perfil se conserva |
| Borrar `Talla` no referenciada (107) | Éxito | Nada; desaparece de los selectores |
| Borrar `RegionTalla` (cualquiera de las 3) | Falla (guarda + FK) | Nada; tiene tallas |
| Borrar `TipoPrenda` (cualquiera de las 4) | Falla (guarda + FK) | Nada; tiene tallas |
| Editar `Talla` usada (PUT) | Éxito | El perfil sigue apuntando al mismo ID, pero cambia de valor/región/prenda sin aviso |
| Borrar `perfil_fisico` | Éxito | Se pierde la talla del empleado/familiar |

### Inferences
- Para el plan de corrección, **editar (PUT) es más seguro que borrar y recrear**: conserva los IDs y no exige tocar `perfil_fisico`.
- Borrar las 107 filas no referenciadas es posible, pero no recomendable sin decidir antes la política de regiones: eliminarlas reduce el catálogo a 8 valores y elimina la posibilidad de capturar tallas futuras.
- La falta de validación de prenda en los serializers de personal/familiares es un agujero real: un cliente API podría guardar un zapato en `tallaCamisaId`; hoy no ocurre (0 mismatch), pero la UI no lo impide a nivel servidor.
- Añadir `UNIQUE (empleadoId)`/`UNIQUE (familiarId)` (o un `CheckConstraint` de exclusividad) cerraría el riesgo de duplicados, pero es DDL y queda fuera de esta auditoría.

### Gaps
- No se probó el borrado en vivo (prohibido); la matriz se deduce de `PROTECT`, `confdeltype='a'` y las guardas de código.
- No hay `ON DELETE`/`ON UPDATE` explícito ni triggers que auditen cambios de talla.

---

## Q7. Pantallas frontend: regiones visibles, filtro por prenda y puntos a corregir

### Takeaway
**Ninguna pantalla filtra por región**; todas filtran (o deberían filtrar) por prenda. Solo **postulación (Ventana 2)** muestra la región en la etiqueta (`L` (US)); registro, edición y familiar la muestran como encabezado de grupo (`US`, `LATAM`, `EUR`); autogestión, catálogos admin, carga masiva, PDFs y "mi expediente" **no la muestran en absoluto**. Hay además una pantalla muerta (`expediente-campos.tsx`) que recibe el catálogo vacío y no filtra por prenda.

### Cited Findings

| # | Pantalla | Archivo | Fuente del catálogo | Filtra por prenda | Región visible | Observación |
|---|---|---|---|---|---|---|
| 1 | Registro de activos/pasivos, paso 6 "Vestimenta" | [paso-physical-profile.tsx:46-52, 127-150](NextJS/src/modules/personal/ui/registrar/paso-physical-profile.tsx) | `getCatalogoDependienteAction("tallas", tipoPrendaId)` | Sí (4 campos) | Sí, encabezado de grupo con `regionCodigo` (`LATAM`/`US`/`EUR`) | Orden lexicográfico; 6 etiquetas repetidas por región |
| 2 | Diálogo "Actualizar vestimenta" | [form-physical-profile-update-dialog.tsx:147-170, 207-220](NextJS/src/modules/personal/ui/dialogs/form-physical-profile-update-dialog.tsx) | `useCatalogoDependiente("tallas", tipoId, { valorActual })` | Sí | Sí, grupo por `regionCodigo` | Sin `respaldo`: si el ID guardado no está en la lista filtrada, el select queda vacío |
| 3 | Mini-expediente de familiar | [familiar-perfil-fisico.tsx:95-123](NextJS/src/modules/familiares/ui/familiar-perfil-fisico.tsx) | `familiaresApi.getTallas()` (los 115) y filtra en cliente | Sí, en cliente | Sí, grupo por `regionCodigo` | Descarga 115 filas para usar ~21; filtro por `tipoPrendaNombre`/`tipoPrendaId` |
| 4 | Postulación, Ventana 2 "Tus tallas" | [seccion-tallas.tsx:21](NextJS/src/modules/postulacion/ui/ventana2/seccion-tallas.tsx) | Catálogo backend por prenda con `region` | Sí | **Sí, en la etiqueta: `valor (REGION)`** | **Única pantalla que desambigua en el texto**; backend valida prenda |
| 5 | Autogestión del trabajador ("Salud y tallas") | [repo_catalogos_lectura_orm.py:68-72](BACKEND/apps/autogestion/infrastructure/repositories/repo_catalogos_lectura_orm.py); [selector-catalogo.tsx:130](NextJS/src/modules/autogestion/ui/solicitudes/selector-catalogo.tsx) | `/api/v1/autogestion/catalogos/tallas-camisa/` etc. | Sí (4 endpoints) | **No**: solo `nombre=valor` | 21 filas de camisa con 6 etiquetas repetidas; el usuario elige a ciegas |
| 6 | Catálogos (admin) | [catalogos-page.tsx:176, 246](NextJS/src/modules/catalogos/ui/catalogos-page.tsx); [catalogos-columns.tsx:67-72](NextJS/src/modules/catalogos/ui/catalogos-columns.tsx); [catalogo-item-dialog.tsx:190-204, 317-345](NextJS/src/modules/catalogos/ui/catalogo-item-dialog.tsx) | `getTallasAction()` (115) | No (lista todo) | **No**: la tabla solo muestra "Nombre" | No hay columna Región ni Prenda; no se puede editar (solo crear/eliminar) |
| 7 | Plantilla de carga masiva | [plantilla_excel.py:159-164](BACKEND/apps/carga_masiva/infrastructure/plantilla_excel.py) | `TallaModel.filter(tipo_prenda__categoria__icontains=...)` + `dict.fromkeys` | Sí (3 prendas; **falta chaqueta**) | **No** | Deduplica por valor: gana la primera aparición; no hay columna de región |
| 8 | Importador masivo de expediente | [carga_masiva_expediente.py:155, 281-289](BACKEND/apps/personal/infrastructure/importadores/carga_masiva_expediente.py) | `cache['tallas'] = {normalizar(valor): obj}` | No (posición: 1.ª camisa, 2.ª pantalón, 3.ª zapatos, 4.ª chaqueta) | **No** | Columna única `tallas` separada por punto y coma o barra vertical; sin validar prenda ni región |
| 9 | Importador de aplicación (carga masiva) | [aplicacion_personales.py:186-205](BACKEND/apps/carga_masiva/infrastructure/aplicacion_personales.py) | `TallaModel.filter(valor__iexact=valor, tipo_prenda__categoria__icontains=prenda).first()` | Sí (por prenda) | **No** | `.first()` sin `order_by`: ante valor repetido elige una región arbitraria (normalmente la de menor ID) |
| 10 | PDF de empleado / pasivo / documentos | [pdf_empleado.py:315-322](BACKEND/apps/personal/infrastructure/pdf_empleado.py); [pdf_pasivo.py:159-161](BACKEND/apps/pasivos/infrastructure/pdf_pasivo.py); [proveedor_trabajador.py:162-164](BACKEND/apps/documentos/infrastructure/proveedor_trabajador.py) | `talla_*_nombre` (solo `valor`) | N/A (salida) | **No** | Un `40` impreso no dice si es LATAM o EUR |
| 11 | "Mi expediente" (autogestión, solo lectura) | [mi-expediente-view.tsx:1364-1400](NextJS/src/modules/autogestion/ui/mi-expediente-view.tsx) | `talla_*_nombre` | N/A | **No** | Fallback `Talla #<id>` si falta el nombre |
| 12 | Formulario completo de expediente (muerto) | [expediente-campos.tsx:319-380](NextJS/src/modules/personal/ui/expediente-campos.tsx) | `catalogos?.tallas` | **No** (mismo array para los 4 campos) | No | `catalogos.tallas` siempre es `[]` en Fase 2 → 4 selects vacíos; no se importa en ninguna parte |

- **Ninguna pantalla filtra por región**: todas las que capturan muestran las 3 regiones juntas para la prenda elegida. La única que muestra las 4 prendas a la vez es el admin de Catálogos; la carga masiva expone solo 3 (sin chaqueta); el resto usa un selector por prenda.
- `listarCatalogosExpediente` devuelve `tallas: []` a propósito desde Fase 2; las tallas se piden por prenda. — [repo-personal-api.ts:246-251, 313](NextJS/src/modules/personal/infrastructure/repositories/repo-personal-api.ts).
- El wizard de registro es reutilizado por el alta directa de pasivos (`PasoPhysicalProfile` en [registrar-pasivo-directo-page.tsx:41](NextJS/src/modules/pasivos/ui/registrar-pasivo-directo-page.tsx)), por lo que cualquier cambio en el paso 6 impacta activos y pasivos.
- `paso-physical-profile` usa `regionCodigo || regionDescripcion || "General"`, es decir muestra códigos (`US`) y no la descripción (`Estados Unidos`). — [paso-physical-profile.tsx:34-43](NextJS/src/modules/personal/ui/registrar/paso-physical-profile.tsx).
- Los 4 selects de `paso-physical-profile` son obligatorios salvo chaqueta (atributo `requerido`); el diálogo de edición replica la obligatoriedad de camisa/pantalón/zapatos. — [paso-physical-profile.tsx:141-150](NextJS/src/modules/personal/ui/registrar/paso-physical-profile.tsx); [form-physical-profile-update-dialog.tsx:93-107](NextJS/src/modules/personal/ui/dialogs/form-physical-profile-update-dialog.tsx).

### Inferences
- La implementación de referencia es **postulación**: incluye `region` en el DTO y en la etiqueta, ordena por prenda/región/valor y valida la prenda en el backend. Las demás deberían converger a ese patrón.
- El mínimo cambio transversal es añadir la región a la etiqueta en autogestión, carga masiva, catálogos admin y PDFs; no requiere tocar la base.
- `expediente-campos.tsx` no es una pantalla viva, pero si se reactivara, mostraría 4 selects vacíos y sin filtro de prenda: es una bomba de tiempo.
- El orden lexicográfico de `listar_tallas` (`order_by('valor')`) desordena US zapato (`10, 10.5, 11, 12, 12.5, 13.5, 5, 6, 7, 8, 8.5, 9.5`) y camisa (`3XL, L, M, S, XL, XS, XXL`). — [repo_personal_orm.py:725](BACKEND/apps/personal/infrastructure/repositories/repo_personal_orm.py); [catalogos_soporte_models.py:184-189](BACKEND/apps/personal/infrastructure/models/catalogos_soporte_models.py).

### Gaps
- No hay pruebas E2E que cubran la selección de talla; solo tests unitarios de esquemas y mapeos.
- No se verificó el render visual real de cada pantalla (solo código); puede haber estilos que oculten el encabezado de grupo.

---

## Q8. Evidencia de importación legada y reglas de mapeo que generaron los valores

### Takeaway
El catálogo **no se sembró desde este repositorio**: la migración solo crea modelos espejo `managed=False`, y el dump previo a la migración ya contenía las mismas 115 filas con ids 128–242 y **cero perfiles físicos**. Los ids consumidos (Talla desde 128, RegionTalla desde 4, perfiles hasta 3.043) son consistentes con que el catálogo y los perfiles se **hayan borrado y reconstruido** en el sistema legado. Las rutas de importación actuales pueden reintroducir valores ambiguos porque resuelven por valor y no por región.

### Cited Findings
- La migración `0002` crea `RegionTallaModel`, `TallaModel` y `TipoPrendaModel` con `managed = False`; no hay `RunPython` ni datos semilla. — [0002_alergiamodel_...py:409-445](BACKEND/apps/personal/migrations/0002_alergiamodel_antecedenteserviciomodel_and_more.py).
- Dump `NUEVABD-GATH_pre-migracion_20260818_154845.sql`:
  - `RegionTalla` con las mismas 3 filas (ids 4, 5, 6). — líneas 17619–17622.
  - `Talla` con las mismas 115 filas e ids 128–242. — líneas 20926–21042.
  - `perfil_fisico` **sin ninguna fila** (`COPY … FROM stdin;` seguido de `\.`). — líneas 23407–23408.
  - Secuencias: `Talla_id_seq = 242`, `RegionTalla_id_seq = 6`, `perfil_fisico_id_seq = 3043`. — líneas 25938, 25917, 26113.
- Estado actual: `perfil_fisico` tiene 2 filas (ids 3044, 3045) y la secuencia está en **3053**; `Talla` sigue en 242 y sus ids son continuos 128–242. — Fuente: SQL-14 y SQL-1.
- No hay rastro de la operación en `audit_log`/`auditoria_log` (0 eventos de tallas) ni cargas en `carga_masiva` (0 filas). — Fuente: SQL-15 y SQL-16.
- Reglas de mapeo actuales que ignoran la región:
  - `carga_masiva_expediente._construir_cache`: `'tallas': {_normalizar(o.valor): o for o in TallaModel.objects.all()}` → una sola entrada por texto; si `S` existe en LATAM y US, **la última fila iterada gana**. — [carga_masiva_expediente.py:155](BACKEND/apps/personal/infrastructure/importadores/carga_masiva_expediente.py).
  - La misma carga lee **una sola columna `tallas`** y asigna por posición: 1.ª camisa, 2.ª pantalón, 3.ª zapatos, 4.ª chaqueta, sin validar prenda ni región. — [carga_masiva_expediente.py:281-289](BACKEND/apps/personal/infrastructure/importadores/carga_masiva_expediente.py).
  - `aplicacion_personales`: `filter(valor__iexact=valor, tipo_prenda__categoria__icontains=prenda).first()`; ante valores repetidos entre regiones, `.first()` decide arbitrariamente (sin `order_by`). — [aplicacion_personales.py:198-201](BACKEND/apps/carga_masiva/infrastructure/aplicacion_personales.py).
  - La plantilla Excel deduplica con `dict.fromkeys(...)`, de modo que solo aparece una etiqueta por valor y se pierde la región; además no incluye chaqueta. — [plantilla_excel.py:159-164](BACKEND/apps/carga_masiva/infrastructure/plantilla_excel.py).
  - Hay una prueba que **exige** que no haya etiquetas repetidas en las plantillas, lo que consagra la deduplicación por valor. — [test_catalogos_desambiguacion_y_persistencia.py:152-183](BACKEND/tests/integration/carga_masiva/test_catalogos_desambiguacion_y_persistencia.py).
- No hay evidencia de que el catálogo se creara por la API/UI de este repo: `crear_talla` exige `region_id` y `tipo_prenda_id`, pero no hay eventos de auditoría ni cargas que expliquen 115 altas. — [repo_catalogos_soporte_orm.py:227-238](BACKEND/apps/personal/infrastructure/repositories/repo_catalogos_soporte_orm.py); [catalogos_soporte_views.py:460-474](BACKEND/apps/personal/presentation/views/catalogos_soporte_views.py).

### Inferences
- La foto histórica más probable: el sistema legado tuvo 3.043 altas de `perfil_fisico` (secuencia), luego se vació la tabla y se reconstruyó el catálogo de tallas desde cero (por eso los ids empiezan en 128/4/5 y no en 1). Sin logs, es una inferencia, no un hecho.
- Las 2 filas actuales se crearon después de la migración (ids 3044/3045); no vienen del dump, que estaba vacío.
- Si se vuelve a usar la carga masiva tal como está, un archivo con `S` o `40` puede escribir una talla de región distinta a la esperada, o incluso una prenda distinta si el orden posicional se altera. Es la vía más probable de corrupción futura.
- La prueba de "sin etiquetas duplicadas" protege la planilla pero **oculta** la ambigüedad: pasar la prueba no significa que el valor sea unívoco.

### Gaps
- No se dispone del repositorio legado ni de sus migraciones; no se puede ver el script exacto que reconstruyó el catálogo.
- No se puede distinguir si los 3.043 ids de `perfil_fisico` fueron borrados o solo consumidos por inserciones revertidas.
- El dump tiene `TipoPrenda_id_seq = 4` con ids 5–8 (inconsistencia de secuencia en el dump); en la base actual la secuencia está en 8, así que se corrigió después. No se pudo determinar cuándo ni cómo.

---

## Implicaciones para el plan de corrección (derivadas de los hallazgos)

### Takeaway
La corrección de datos es barata; la de diseño es la que evita reincidencia. El orden seguro es: decidir política de región → corregir el único perfil mixto → etiquetar/desambiguar el catálogo → cerrar las rutas de escritura que ignoran la región.

### Cited Findings
- Solo hay 8 referencias que preservar; las 107 filas restantes se pueden renombrar, archivar o borrar sin afectar perfiles. — SQL-9 y SQL-11.
- El perfil mixto es uno solo (empleado 11888) y se puede corregir con un `UPDATE` de sus 3 campos US o de su zapato, según la política que se elija; la auditoría no lo modifica.
- Editar una talla por `PUT` conserva el ID y no rompe la FK; borrar y recrear sí obliga a repuntar el perfil. — Q6.
- Las rutas que hoy pueden escribir una talla incorrecta sin validación son: serializer de empleado, serializer de familiar, repositorio de familiares, carga masiva (posición/valor) y plantilla (dedupe). — Q6 y Q8.
- Las pantallas que requieren el mismo arreglo de etiqueta de región son: registro (paso 6), edición de vestimenta, familiar, autogestión, catálogos admin, carga masiva y PDFs/documentos; postulación ya lo hace bien. — Q7.

### Inferences
- Si se decide que la región es una **preferencia del trabajador**, hará falta un campo explícito (o una regla por país de residencia) y no se podrá inferir del catálogo.
- Si se decide que la región es **geografía de dotación**, EUR probablemente sobra y LATAM/US deben convivir con etiquetas explícitas.
- La limpieza de valores infantiles no debe ser un `DELETE` masivo: con 0 uso, basta separar la serie (p. ej., una región/segmento "infantil") o excluirla por edad en las pantallas; borrarla impide capturar hijos de familiares en el futuro.
- Añadir validación de prenda en los serializers de personal/familiares es un cambio pequeño con alto retorno: hoy la API acepta un zapato como talla de camisa.

### Gaps
- La política de región (nacionalidad, residencia, preferencia o proveedor) no está definida en el sistema ni en la documentación; la auditoría no puede decidirla.
- No hay una decisión documentada sobre si EUR debe seguir disponible; la nota hermana de EUR valida el rango como adulto, pero GATH no tiene demanda.

---

## Limitaciones globales

### Takeaway
La auditoría cubre datos y código, pero no puede reconstruir la intención histórica ni validar visualmente cada pantalla.

### Cited Findings
- Base consultada: solo `GATH`; `test_GATH` existe pero está vacía (0 tallas, 0 perfiles, 0 empleados). — `psql test_GATH`.
- No se inspeccionaron las bases legadas (`NUEVABD-GATH` no está en el clúster; solo su dump).
- No se ejecutaron pruebas de escritura ni de borrado; la matriz de Q6 es normativa, no empírica.
- No se abrieron las pantallas en un navegador; el análisis de Q7 es estático.

### Inferences
- Los hallazgos de datos son concluyentes para el estado actual; los de comportamiento futuro (qué pasará al borrar/editar) se apoyan en el código y en las restricciones declaradas.

### Gaps
- Falta una prueba de integración que ejercite el borrado de una talla referenciada y el alta con una talla de otra prenda.
- No hay datos de producción de dotación (pedidos, entregas) que permitan saber qué tallas se necesitan realmente; `perfil_fisico` no es un registro de demanda.
