namespace GymApp.Services;

/// <summary>
/// Calcula las fechas de una membresía nueva.
///
/// REGLA DE NEGOCIO: un cliente no puede tener más de una membresía activa a la
/// vez. Cuando ya tiene una vigente y compra otra (renovación), los días NO se
/// pierden: el nuevo período se empalma con el que le quedaba, así que el
/// cliente conserva todo el tiempo que había pagado.
///
///   Cliente con membresía hasta el 15/11, compra un Mensual (30 días):
///     - replaces desde hoy  -> 10/11 .. 10/12   (los 5 días restantes se pierden)
///     - ACUMULA (esta clase)-> 16/11 .. 15/12   (los 5 días se conservan, gana 30 más)
///
/// Si la membresía previa ya venció, la nueva arranca desde hoy. Acumular sobre
/// una fecha vencida regalaría días que el cliente nunca pagó.
///
/// IMPORTANTE: el empalme deja la nueva membresía con FechaInicio en el futuro
/// (mañana, respecto de una renovación hecha hoy). Eso es correcto y es la única
/// forma de respetar "una sola activa": si la vieja siguiera activa hasta que
/// expire, coexistirían dos activas y el índice único de la base lo rechazaría.
/// La membresía anterior queda en el historial con Activa = false, no se borra.
/// </summary>
public static class MembresiaFechas
{
    /// <summary>
    /// Devuelve (FechaInicio, FechaFin) para una membresía de <paramref name="duracionDias"/>.
    /// </summary>
    /// <param name="hoy">Fecha de negocio (zona del cliente).</param>
    /// <param name="membresiaVigenteHasta">
    /// FechaFin de la membresía activa actual del cliente, o null si no tiene
    /// ninguna activa. Si esa fecha ya pasó, se ignora y la nueva arranca desde hoy.
    /// </param>
    /// <param name="duracionDias">Duración del plan comprado.</param>
    public static (DateOnly Inicio, DateOnly Fin) Calcular(
        DateOnly hoy,
        DateOnly? membresiaVigenteHasta,
        int duracionDias)
    {
        if (duracionDias <= 0)
            throw new ArgumentOutOfRangeException(
                nameof(duracionDias),
                duracionDias,
                "La duración en días debe ser mayor a cero.");

        // Solo acumulamos contra una membresía que todavía no venció.
        if (membresiaVigenteHasta is DateOnly hasta && hasta >= hoy)
        {
            // Inicio = día siguiente al vencimiento viejo (sin huecos ni solapamiento),
            // Fin = vencimiento viejo + duración (los días previos no se pierden).
            return (hasta.AddDays(1), hasta.AddDays(duracionDias));
        }

        return (hoy, hoy.AddDays(duracionDias));
    }
}