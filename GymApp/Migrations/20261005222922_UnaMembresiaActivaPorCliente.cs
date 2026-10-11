using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GymApp.Migrations
{
    /// <inheritdoc />
    public partial class UnaMembresiaActivaPorCliente : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Pre-chequeo: sin esto, si hay un cliente con dos membresias activas la
            // migracion falla con un 23505 que no dice QUE cliente es el culpable ni
            // por que. Acamos los datos invalidos y los mostramos.
            migrationBuilder.Sql("""
                DO $$
                DECLARE
                    v_invalidos text;
                BEGIN
                    -- El GROUP BY va en una subconsulta: no se puede anidar
                    -- COUNT(*) dentro de string_agg(), Postgres lo rechaza con
                    -- 42803 "aggregate function calls cannot be nested".
                    SELECT string_agg(ofensores.detalle, E'\n  - ')
                    INTO v_invalidos
                    FROM (
                        SELECT
                            c."Nombre" || ' ' || c."Apellido" ||
                            ' (Id ' || c."Id" || ', ' || COUNT(*) || ' activas)' AS detalle
                        FROM "Membresias" m
                        JOIN "Clientes" c ON c."Id" = m."ClienteId"
                        WHERE m."Activa" = true
                        GROUP BY c."Id", c."Nombre", c."Apellido"
                        HAVING COUNT(*) > 1
                    ) AS ofensores;

                    IF v_invalidos IS NOT NULL THEN
                        RAISE EXCEPTION
                            'No se puede aplicar UX_Membresias_UnaActivaPorCliente: estos clientes tienen mas de una membresia activa:%  - %',
                            E'\n', v_invalidos;
                    END IF;
                END $$;
                """);

            // El indice plano sobre ClienteId se reemplaza por el parcial unico:
            // cubren la misma columna, asi que los dos juntos son redundantes.
            migrationBuilder.DropIndex(
                name: "IX_Membresias_ClienteId",
                table: "Membresias");

            // GARANTIA REAL de la regla de negocio: un cliente no puede tener dos
            // membresias activas. El filtro "WHERE Activa = true" lo hace parcial,
            // asi que el historial de membresias inactivas no se ve afectado.
            //
            // Este indice es lo que frena las compras simultaneas para el mismo
            // cliente: dos requests que pasan el chequeo del servicio al mismo
            // tiempo igual chocan aca. Un "if" en C# no serializa.
            migrationBuilder.CreateIndex(
                name: "UX_Membresias_UnaActivaPorCliente",
                table: "Membresias",
                column: "ClienteId",
                unique: true,
                filter: "\"Activa\" = true");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "UX_Membresias_UnaActivaPorCliente",
                table: "Membresias");

            migrationBuilder.CreateIndex(
                name: "IX_Membresias_ClienteId",
                table: "Membresias",
                column: "ClienteId");
        }
    }
}