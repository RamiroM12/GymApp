-- ============================================================================
--  NORMALIZAR DESCRIPCION DE PAGOS
-- ============================================================================
--  Regenera la "Descripcion" de TODOS los pagos existentes con el formato
--  canonico que ya usa el backend al crear compras nuevas:
--
--      Pago de membresía {TipoMembresia.Nombre} - {MetodoPago.Nombre}
--      ej: "Pago de membresía Mensual - Efectivo"
--
--  Por que: las compras nuevas (AutomatizacionService.ComprarMembresiaAsync y
--  PagoService.CreatePagoAsync) ya guardan este texto, pero los pagos historicos
--  quedaron con textos sueltos ("Pago mensual", "Transferencia bancaria", etc.),
--  sobre todo los del seed-dev.sql. Este script los alinea a todos.
--
--  Idempotente: el IS DISTINCT FROM evita reescribir filas que ya estan
--  correctas, asi que se puede correr las veces que haga falta.
--
--  Uso:
--    psql "$CONN" -f normalizar-descripcion-pagos.sql
--  (o pegar el bloque en el SQL editor de Supabase)
-- ============================================================================

BEGIN;

-- Preview: cuantas filas cambian y como quedarian (opcional, se puede omitir).
-- SELECT p."Id", p."Descripcion" AS antes,
--        'Pago de membresía ' || tm."Nombre" || ' - ' || mp."Nombre" AS despues
-- FROM "Pagos" p
-- JOIN "Membresias" m      ON m."Id"  = p."MembresiaId"
-- JOIN "TiposMembresia" tm ON tm."Id" = m."TipoMembresiaId"
-- JOIN "MetodosPago" mp    ON mp."Id" = p."MetodoPagoId"
-- WHERE p."Descripcion" IS DISTINCT FROM
--       ('Pago de membresía ' || tm."Nombre" || ' - ' || mp."Nombre")
-- ORDER BY p."Id";

UPDATE "Pagos" p
SET "Descripcion" = 'Pago de membresía ' || tm."Nombre" || ' - ' || mp."Nombre"
FROM "Membresias" m,
     "TiposMembresia" tm,
     "MetodosPago" mp
WHERE m."Id"  = p."MembresiaId"
  AND tm."Id" = m."TipoMembresiaId"
  AND mp."Id" = p."MetodoPagoId"
  AND p."Descripcion" IS DISTINCT FROM
      ('Pago de membresía ' || tm."Nombre" || ' - ' || mp."Nombre");

-- Verificacion: no debe quedar NINGUNA fila con formato distinto.
-- Debe devolver 0.
SELECT count(*) AS pagos_con_formato_incorrecto
FROM "Pagos" p
JOIN "Membresias" m      ON m."Id"  = p."MembresiaId"
JOIN "TiposMembresia" tm ON tm."Id" = m."TipoMembresiaId"
JOIN "MetodosPago" mp    ON mp."Id" = p."MetodoPagoId"
WHERE p."Descripcion" IS DISTINCT FROM
      ('Pago de membresía ' || tm."Nombre" || ' - ' || mp."Nombre");

COMMIT;
