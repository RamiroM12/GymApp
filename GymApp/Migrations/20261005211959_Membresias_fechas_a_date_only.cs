using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GymApp.Migrations
{
    /// <inheritdoc />
    public partial class Membresias_fechas_a_date_only : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // FechaInicio/FechaFin pasan de timestamptz a date.
            //
            // NO alcanza con un cast directo a ::date: la columna guarda el
            // instante en UTC, y en Argentina (UTC-3) toda membresía creada
            // entre las 21:00 y las 24:00 locales tiene la fecha UTC un día
            // adelante. Un cast a ::date conservaría ese día incorrecto y
            // correría la membresía un día para esas filas.
            //
            // AT TIME ZONE 'America/Argentina/Buenos_Aires' lleva el instante a
            // la hora local (timestamptz -> timestamp) y recién ahí ::date
            // toma el día calendario que el usuario realmente contracted.
            migrationBuilder.Sql(
                @"ALTER TABLE ""Membresias""
                  ALTER COLUMN ""FechaInicio"" TYPE date
                  USING (""FechaInicio"" AT TIME ZONE 'America/Argentina/Buenos_Aires')::date;");

            migrationBuilder.Sql(
                @"ALTER TABLE ""Membresias""
                  ALTER COLUMN ""FechaFin"" TYPE date
                  USING (""FechaFin"" AT TIME ZONE 'America/Argentina/Buenos_Aires')::date;");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // Vuelta a timestamptz. Se usa AT TIME ZONE para no depender del
            // TimeZone del servidor de base de datos.
            migrationBuilder.Sql(
                @"ALTER TABLE ""Membresias""
                  ALTER COLUMN ""FechaInicio"" TYPE timestamp with time zone
                  USING (""FechaInicio""::timestamp AT TIME ZONE 'America/Argentina/Buenos_Aires');");

            migrationBuilder.Sql(
                @"ALTER TABLE ""Membresias""
                  ALTER COLUMN ""FechaFin"" TYPE timestamp with time zone
                  USING (""FechaFin""::timestamp AT TIME ZONE 'America/Argentina/Buenos_Aires');");
        }
    }
}