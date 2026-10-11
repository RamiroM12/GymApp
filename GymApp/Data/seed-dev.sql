-- ============================================================================
--  SEED DE DESARROLLO - GymApp
-- ============================================================================
--  Ejecutar desde el SQL Editor de Supabase o con psql, contra la base de
--  DESARROLLO. NO correr contra produccion.
--
--  Que hace:
--   1. Borra Clientes / Membresias / Pagos (datos transaccionales).
--   2. MetodosPago (sembrado por EF con HasData, Ids 1-4) y TiposMembresia
--      (configuracion de planes) NO se borran: solo se COMPLETAN si faltan,
--      con un WHERE NOT EXISTS. Nunca se les cambia un Id ya existente.
--   3. Inserta clientes TODOS con DNI, que es lo que falta en los datos viejos.
--   4. Inserta membresias que cubren cada estado y CADA borde del umbral de
--      "Por vencer" (3 dias), para poder verificar la logica a ojo.
--   5. Inserta pagos en varios estados y metodos.
--
--  Idempotente: se puede correr N veces, siempre arranca de 0.
--
--  ORDEN EN SUPABASE (dev existente):
--    1) correr ESTE seed
--    2) recien despues, dotnet ef database update
--  Al reves (migrar primero) el indice unico UX_Membresias_UnaActivaPorCliente
--  puede fallar si los datos viejos tienen mas de una membresia activa por
--  cliente. El seed limpia y deja 1 activa por cliente, asi que la migracion
--  pasa limpia.
--  Por eso mismo ESTE ARCHIVO NO PUEDE NOMBRAR columnas que agregan las
--  migraciones nuevas: al correr el seed todavia no existen. (Ya paso con
--  "RequestId": ver el chequeo [B] al final, que ahora es condicional.)
--
--  Validado contra Postgres 16 con TODAS las migraciones desde cero
--  (base recien creada) y 3 corridas consecutivas.
--  Validado tambien SIN la migracion IdempotenciaRequestIdEnPagos aplicada,
--  que es el estado real de Supabase al momento de sembrar.
--
--  Reglas de negocio nuevas que este seed respeta, pero NO ejercita:
--   * UX_Membresias_UnaActivaPorCliente (indice parcial): cada cliente tiene
--     COMO MAXIMO una membresia Activa=true. El seed la cumple (9 activas,
--     1 por cliente), pero como inserta fechas absolutas a mano, NO pasa por
--     la logica de acumulacion de MembresiaFechas.Calcular. Esa regla vive en
--     C# y se prueba contra la API, no aca.
--   * UX_Pagos_RequestId_Idempotencia (indice parcial): los pagos de aca no
--     nacen de ComprarMembresia, asi que RequestId queda NULL y quedan FUERA
--     del indice. Es correcto y a proposito.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Fecha de negocio
-- ----------------------------------------------------------------------------
-- Debe coincidir con FechaNegocio del backend (DateOnly.FromDateTime
-- (DateTime.Now)) y con el dia local del navegador. Por eso se usa la zona
-- Argentina en lugar de CURRENT_DATE pelado: el servidor de Supabase corre en
-- UTC, y CURRENT_DATE a las 22:00 ART ya seria el dia siguiente.
CREATE TEMP TABLE _seed_ctx AS
SELECT (CURRENT_TIMESTAMP AT TIME ZONE 'America/Argentina/Buenos_Aires')::date AS hoy;

-- ----------------------------------------------------------------------------
-- 2. Preflight
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  v_clientes   bigint;
  v_membresias bigint;
  v_pagos      bigint;
  v_planes     bigint;
BEGIN
  SELECT count(*) INTO v_clientes   FROM "Clientes";
  SELECT count(*) INTO v_membresias FROM "Membresias";
  SELECT count(*) INTO v_pagos      FROM "Pagos";
  SELECT count(*) INTO v_planes     FROM "TiposMembresia";

  RAISE NOTICE '--- ANTES --- clientes=% membresias=% pagos=% planes=%',
    v_clientes, v_membresias, v_pagos, v_planes;
END $$;

-- ----------------------------------------------------------------------------
-- 3. Reset de datos transaccionales
-- ----------------------------------------------------------------------------
-- RESTART IDENTITY reinicia las secuencias para que los Id vuelvan a 1.
-- CASCADE es necesario porque Membresias referencia a Clientes, y Pagos
-- referencia a Clientes y a Membresias.
-- NO se truncan TiposMembresia ni MetodosPago: Membresias y Pagos solo los
-- REFERENCIAN, nunca al reves, asi que CASCADE no los alcanza.
TRUNCATE TABLE "Pagos", "Membresias", "Clientes" RESTART IDENTITY CASCADE;

-- ----------------------------------------------------------------------------
-- 4. Planes (solo si faltan)
-- ----------------------------------------------------------------------------
INSERT INTO "TiposMembresia" ("Nombre", "DuracionDias", "Precio", "Activa")
SELECT v.nombre, v.duracion, v.precio, true
FROM (VALUES
  ('Diario',       1,   5000.00::numeric),
  ('Semanal',      7,  12000.00::numeric),
  ('Mensual',     30,  28000.00::numeric),
  ('Trimestral',  90,  70000.00::numeric),
  ('Anual',      365, 250000.00::numeric)
) AS v(nombre, duracion, precio)
WHERE NOT EXISTS (
  SELECT 1 FROM "TiposMembresia" t WHERE t."Nombre" = v.nombre
);

-- ----------------------------------------------------------------------------
-- 5. Metodos de pago (defensivo: normalmente ya estan por HasData de EF)
-- ----------------------------------------------------------------------------
INSERT INTO "MetodosPago" ("Id", "Nombre")
SELECT v.id, v.nombre
FROM (VALUES
  (1, 'Efectivo'), (2, 'Transferencia'), (3, 'Tarjeta'), (4, 'MercadoPago')
) AS v(id, nombre)
WHERE NOT EXISTS (SELECT 1 FROM "MetodosPago" m WHERE m."Id" = v.id);

-- ----------------------------------------------------------------------------
-- 6. Clientes - TODOS con DNI
-- ----------------------------------------------------------------------------
-- RETURNING dentro de un CTE es la unica forma de capturar los Id que genera
-- la secuencia sin fijarlos a mano. Fijarlos a mano dejaria la secuencia sin
-- avanzar y el proximo INSERT real colisionaria.
CREATE TEMP TABLE _seed_clientes ("Id" int, "Email" text, "Dni" text);

WITH ins AS (
  INSERT INTO "Clientes"
    ("Nombre", "Apellido", "Dni", "Telefono", "Email", "FechaRegistro", "Activo")
  SELECT
    v.nombre, v.apellido, v.dni, v.tel, v.email,
    CURRENT_TIMESTAMP,   -- FechaRegistro es un INSTANTE (timestamptz), UTC va bien
    true
  FROM (VALUES
    ('Ana',      'Gomez',  '30111222', '11-2233-4455', 'ana.gomez@test.com'),
    ('Bruno',    'Diaz',   '32222333', '11-2233-4456', 'bruno.diaz@test.com'),
    ('Carla',    'Ruiz',   '34333444', '11-2233-4457', 'carla.ruiz@test.com'),
    ('Diego',    'Soto',   '36444555', '11-2233-4458', 'diego.soto@test.com'),
    ('Elena',    'Diaz',   '37555666', '11-2233-4459', 'elena.diaz@test.com'),
    ('Facundo',  'Paz',    '38666777', '11-2233-4460', 'facundo.paz@test.com'),
    ('Nora',     'Rios',   '39777888', '11-2233-4461', 'nora.rios@test.com'),
    ('Lucas',    'Vega',   '40888999', '11-2233-4462', 'lucas.vega@test.com'),
    ('Gabriela', 'Ruiz',   '41999000', '11-2233-4463', 'gabriela.ruiz@test.com'),
    ('Hector',   'Luna',   '42000111', '11-2233-4464', 'hector.luna@test.com'),
    ('Isabel',   'Mora',   '43000222', '11-2233-4465', 'isabel.mora@test.com'),
    ('Karen',    'Diaz',   '44000333', '11-2233-4466', 'karen.diaz@test.com'),
    ('Martin',   'Paz',    '45000444', '11-2233-4467', 'martin.paz@test.com'),
    ('Joaquin',  'Rios',   '46000555', '11-2233-4468', 'joaquin.rios@test.com'),
    ('Raul',     'Perez',  '47000666', '11-2233-4469', 'raul.perez@test.com')
  ) AS v(nombre, apellido, dni, tel, email)
  RETURNING "Id", "Email", "Dni"
)
INSERT INTO _seed_clientes ("Id", "Email", "Dni") SELECT * FROM ins;

-- ----------------------------------------------------------------------------
-- 7. Membresias
-- ----------------------------------------------------------------------------
-- FechaInicio = hoy + dias_inicio   (negativo = pasado, positivo = futuro)
-- FechaFin    = hoy + dias_fin
-- "d" = dias_fin = dias que faltan para vencer.
--
--  email                 plan        inicio  d     activa  estado esperado      por_vencer_3d
--  --------------------  ----------  ------  -----  ------  -------------------  -------------
--  ana.gomez             Diario          0     0    true    Activo               TRUE  <- vence hoy
--  bruno.diaz            Diario         -1     1    true    Activo               TRUE
--  carla.ruiz            Semanal        -2     2    true    Activo               TRUE
--  diego.soto            Diario         -3     3    true    Activo               TRUE  <- BORDE incl.
--  elena.diaz            Diario         -4     4    true    Activo               FALSE <- BORDE excl.
--  facundo.paz           Semanal        -7     7    true    Activo               FALSE
--  lucas.vega            Mensual        -5    30    true    Activo               FALSE (esNuevo)
--  nora.rios             Trimestral      5    35    true    Activo               FALSE (inicio futuro)
--  raul.perez (vieja)    Mensual      -100   -60    false   (ignorar)            FALSE
--  raul.perez (activa)   Mensual      -100    30    true    Activo               FALSE (Max toma +30)
--  gabriela.ruiz         Mensual       -31    -1    false   Vencido              FALSE
--  hector.luna           Mensual       -35    -5    false   Vencido              FALSE
--  isabel.mora           Trimestral   -125   -35    false   SinMembresia        FALSE (>30 dias)
--  karen.diaz            Mensual       -30     0    false   Vencido              FALSE
--  martin.paz            Mensual       -60   -15    false   Vencido              FALSE
--  joaquin.rios          (ninguna)                            SinMembresia        FALSE
--
-- Nota sobre "inactiva pero vigente": Estado lo decide el flag Activa, NO la
-- fecha (ver ObtenerEstadoCliente en ClienteService). Por eso karen.diaz con
-- FechaFin = hoy pero Activa = false da Vencido, no Activo.
INSERT INTO "Membresias"
  ("ClienteId", "TipoMembresiaId", "FechaInicio", "FechaFin", "Activa")
SELECT
  c."Id",
  p."Id",
  ctx.hoy + v.dias_inicio,
  ctx.hoy + v.dias_fin,
  v.activa
FROM (VALUES
  ('ana.gomez@test.com',     'Diario',       0,   0, true),
  ('bruno.diaz@test.com',    'Diario',      -1,   1, true),
  ('carla.ruiz@test.com',    'Semanal',     -2,   2, true),
  ('diego.soto@test.com',    'Diario',      -3,   3, true),
  ('elena.diaz@test.com',    'Diario',      -4,   4, true),
  ('facundo.paz@test.com',   'Semanal',     -7,   7, true),
  ('lucas.vega@test.com',    'Mensual',     -5,  30, true),
  ('nora.rios@test.com',     'Trimestral',   5,  35, true),
  ('raul.perez@test.com',    'Mensual',   -100, -60, false),
  ('raul.perez@test.com',    'Mensual',   -100,  30, true),
  ('gabriela.ruiz@test.com', 'Mensual',    -31,  -1, false),
  ('hector.luna@test.com',   'Mensual',    -35,  -5, false),
  ('isabel.mora@test.com',   'Trimestral', -125, -35, false),
  ('karen.diaz@test.com',    'Mensual',    -30,   0, false),
  ('martin.paz@test.com',    'Mensual',    -60, -15, false)
) AS v(email, plan, dias_inicio, dias_fin, activa)
CROSS JOIN _seed_ctx ctx
JOIN "TiposMembresia" p ON p."Nombre" = v.plan
JOIN _seed_clientes  c   ON c."Email"  = v.email;

-- ----------------------------------------------------------------------------
-- 8. Pagos
-- ----------------------------------------------------------------------------
-- FechaPago es un INSTANTE (timestamptz), no fecha de calendario, asi que aqui
-- CURRENT_TIMESTAMP con intervalos es correcto.
--
-- El LATERAL elige la membresia que mas tarde termina del cliente, sin filtrar
-- por Activa a proposito: asi el pago de Gabriela (membresia ya vencida) se
-- cuelga igual, que es justamente un caso real que hay que poder ver en pantalla
-- (pago de un cliente que dejo de venir).
--
-- NO se menciona RequestId: estos pagos no nacen de ComprarMembresiaAsync, asi
-- que la columna queda NULL. Con "RequestId" IS NOT NULL en el indice
-- UX_Pagos_RequestId_Idempotencia, quedan fuera de la restriccion. Correcto:
-- el seed fabrica pagos, no simula compras concurrentes.
INSERT INTO "Pagos"
  ("ClienteId", "MembresiaId", "MetodoPagoId", "FechaPago", "Monto", "Descripcion", "Estado")
SELECT
  c."Id",
  m."Id",
  v.metodo,
  CURRENT_TIMESTAMP - (v.dias_atras || ' days')::interval,
  v.monto,
  v.descripcion,
  v.estado
FROM (VALUES
  ('ana.gomez@test.com',     1, 0,  28000.00::numeric, 'Pago mensual',              'Completado'),
  ('bruno.diaz@test.com',    2, 1,  28000.00::numeric, 'Transferencia bancaria',     'Completado'),
  ('carla.ruiz@test.com',    4, 2,  70000.00::numeric, 'Pago trimestral',           'Completado'),
  ('elena.diaz@test.com',    4, 3,  28000.00::numeric, 'MercadoPago',               'Completado'),
  ('lucas.vega@test.com',    1, 1,  28000.00::numeric, 'Pago mensual',              'Pendiente'),
  ('facundo.paz@test.com',   2, 9,  12000.00::numeric, 'Pago semanal',              'Fallido'),
  ('gabriela.ruiz@test.com', 4, 45, 28000.00::numeric, 'Membresia vencida',         'Completado'),
  ('raul.perez@test.com',    1, 100,28000.00::numeric, 'Pago del mes pasado',       'Completado')
) AS v(email, metodo, dias_atras, monto, descripcion, estado)
JOIN _seed_clientes c ON c."Email" = v.email
JOIN LATERAL (
  SELECT m."Id"
  FROM "Membresias" m
  WHERE m."ClienteId" = c."Id"
  ORDER BY m."FechaFin" DESC
  LIMIT 1
) m ON true;

-- ----------------------------------------------------------------------------
-- 8.1 Normalizar descripcion de pagos
-- ----------------------------------------------------------------------------
-- Los VALUES de arriba traen textos sueltos solo como dato de arranque. El
-- formato canonico que usa el backend en compras nuevas es:
--     "Pago de membresía {TipoMembresia} - {MetodoPago}"
-- (ver AutomatizacionService.ComprarMembresiaAsync). Se aplica aca mismo para
-- que la base quede consistente de una y no haga falta correr ademas
-- normalizar-descripcion-pagos.sql.
UPDATE "Pagos" p
SET "Descripcion" = 'Pago de membresía ' || tm."Nombre" || ' - ' || mp."Nombre"
FROM "Membresias" m,
     "TiposMembresia" tm,
     "MetodosPago" mp
WHERE m."Id"  = p."MembresiaId"
  AND tm."Id" = m."TipoMembresiaId"
  AND mp."Id" = p."MetodoPagoId";

COMMIT;

-- ============================================================================
--  VERIFICACION
--  Esperado: 15 clientes, 15 membresias, 8 pagos, 5 planes, 4 metodos de pago.
--  Validado en base nueva creada desde cero con las 7 migraciones y 3 corridas
--  consecutivas: los numeros no se mueven.
--  d = dias_fin (dias que faltan). por_vencer_3d debe ser TRUE solo para
--  d en {0, 1, 2, 3} de los clientes con membresia activa.
--  Despues de esta tabla vienen los chequeos de invariantes [A] y [B].
-- ============================================================================
WITH ctx AS (
  SELECT (CURRENT_TIMESTAMP AT TIME ZONE 'America/Argentina/Buenos_Aires')::date AS hoy
),
agg AS (
  SELECT
    c."Id",
    c."Nombre" || ' ' || c."Apellido" AS cliente,
    c."Dni",
    max(m."FechaFin") FILTER (WHERE m."Activa") AS fin_activa,
    max(m."FechaFin")                          AS fin_cualquiera,
    count(m."Id")                              AS membresias
  FROM "Clientes" c
  LEFT JOIN "Membresias" m ON m."ClienteId" = c."Id"
  GROUP BY c."Id", c."Nombre", c."Apellido", c."Dni"
)
SELECT
  a.cliente,
  a."Dni",
  a.membresias AS memb,
  (a.fin_activa - ctx.hoy) AS d_activa,
  (a.fin_cualquiera - ctx.hoy) AS d_cualquiera,
  CASE
    WHEN a.fin_activa IS NOT NULL THEN 'Activo'
    WHEN a.fin_cualquiera IS NULL THEN 'SinMembresia'
    WHEN ctx.hoy > a.fin_cualquiera + 30 THEN 'SinMembresia'
    ELSE 'Vencido'
  END AS estado_calculado,
  (a.fin_activa IS NOT NULL AND a.fin_activa <= ctx.hoy + 3) AS por_vencer_3d
FROM agg a
CROSS JOIN ctx
ORDER BY a."Id";

-- ---------------------------------------------------------------------------
--  VERIFICACION DE INVARIANTES (los que las migraciones nuevas van a exigir)
--  Si alguno de estos dos SELECTs devuelve filas, el seed NO es valido y el
--  indice correspondiente haria fallar el INSERT igual. Se chequean aca para
--  que el error se vea en el reporte, no en un 23505 a medias.
-- ---------------------------------------------------------------------------
-- [A] max 1 membresia activa por cliente.
--     Debe devolver 0 filas.
SELECT c."Email", count(*) AS activas_que_deberian_ser_1
FROM "Membresias" m
JOIN "Clientes" c ON c."Id" = m."ClienteId"
WHERE m."Activa" = true
GROUP BY c."Email"
HAVING count(*) > 1;

-- [B] RequestId en los pagos sembrados: deben ser TODOS NULL.
--     El TRUNCATE de mas arriba deja la tabla con SOLO las 8 filas del INSERT
--     de la seccion 5, y ese INSERT no nombra "RequestId" -> quedan NULL por
--     construccion. El chequeo existe por si alguien saca el TRUNCATE y deja
--     pagos fabricados de una corrida vieja.
--
--     *** OJO CON EL ORDEN (bug corregido) ***
--     "RequestId" la agrega la migracion 20261005230007_IdempotenciaRequestIdEnPagos,
--     y esa migracion va DESPUES del seed a proposito, para que el indice
--     UX_Membresias_UnaActivaPorCliente no falle por datos sucios. Es decir:
--     al correr este seed contra Supabase, la columna TODAVIA NO EXISTE.
--     Un SELECT pelado que la nombre no compila y tira
--     "ERROR 42703: column RequestId does not exist".
--     Por eso el chequeo va guardado por un IF EXISTS: si la columna esta se
--     valida, y si no esta (escenario normal al sembrar antes de migrar) se
--     avisa por NOTICE y se sigue. En ambos casos el seed termina bien.
DO $$
DECLARE
  v_no_null int;
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND table_name   = 'Pagos'
      AND column_name  = 'RequestId'
  ) THEN
    EXECUTE 'SELECT count(*) FROM "Pagos" WHERE "RequestId" IS NOT NULL'
      INTO v_no_null;
    IF v_no_null <> 0 THEN
      RAISE EXCEPTION
        'Check [B] FALLO: % pagos con RequestId no nulo; el indice UX_Pagos_RequestId_Idempotencia los rechazaria',
        v_no_null;
    END IF;
    RAISE NOTICE 'Check [B] OK: 0 pagos con RequestId no nulo';
  ELSE
    RAISE NOTICE 'Check [B] OMITIDO: "Pagos"."RequestId" todavia no existe (migracion IdempotenciaRequestIdEnPagos sin aplicar). Es lo esperado si corres el seed antes de migrar.';
  END IF;
END $$;

-- ============================================================================
--  NOTA
--  La migracion 20261002225002_AddDniAClientes esta VACIA (Up y Down sin cuerpo).
--  La columna Dni la agrega en realidad la migracion siguiente,
--  20261003024307_AddContadoresYObtenerSocios. Verificado creando la base desde
--  cero con dotnet ef database update: la columna aparece correctamente como
--  character varying(20) NOT NULL. No hay nada que arreglar, pero si alguna vez
--  la base se rompe, ese es el archivo que confunde al buscar el origen.
-- ============================================================================