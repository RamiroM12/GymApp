namespace GymApp.Helpers
{
    /// <summary>
    /// Utilidades de zona horaria del negocio.
    ///
    /// Argentina es UTC-3 todo el año (no aplica horario de verano desde 2009).
    ///
    /// Regla del proyecto: se PERSISTE en UTC (Pago.FechaPago = DateTime.UtcNow),
    /// pero se MUESTRA y se INTERPRETA en hora argentina. Un rango de fechas que
    /// el usuario elige ("del 1 al 30 de junio") son días ART: antes de compararlos
    /// contra la columna UTC hay que convertir esas fronteras locales a UTC, o el
    /// filtro se corre un día en los bordes.
    /// </summary>
    public static class TimeZoneHelper
    {
        private static readonly TimeZoneInfo ArgentinaZone = ResolveArgentina();

        private static TimeZoneInfo ResolveArgentina()
        {
            // IANA funciona en Linux/macOS y en .NET 6+ sobre Windows (ICU).
            // "Argentina Standard Time" es el fallback clásico de Windows.
            foreach (var id in new[] { "America/Argentina/Buenos_Aires", "Argentina Standard Time" })
            {
                try { return TimeZoneInfo.FindSystemTimeZoneById(id); }
                catch (TimeZoneNotFoundException) { }
                catch (InvalidTimeZoneException) { }
            }

            return TimeZoneInfo.Utc;
        }

        /// <summary>Convierte un instante UTC a hora local argentina.</summary>
        public static DateTime ToArgentina(DateTime value)
        {
            var utc = value.Kind == DateTimeKind.Utc
                ? value
                : DateTime.SpecifyKind(value, DateTimeKind.Utc);

            return TimeZoneInfo.ConvertTimeFromUtc(utc, ArgentinaZone);
        }

        /// <summary>
        /// Toma una fecha local sin hora (hora argentina) y devuelve el instante
        /// UTC equivalente a su medianoche. Es la función para armar las fronteras
        /// de un rango: inicio = medianoche ART del primer día; fin = medianoche
        /// ART del día siguiente al último (frontera EXCLUSIVA).
        /// </summary>
        public static DateTime ArgentinaMidnightToUtc(DateTime localDate)
        {
            var unspecified = DateTime.SpecifyKind(localDate.Date, DateTimeKind.Unspecified);
            return TimeZoneInfo.ConvertTimeToUtc(unspecified, ArgentinaZone);
        }
    }
}
