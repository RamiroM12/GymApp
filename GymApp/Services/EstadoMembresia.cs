using System.Linq.Expressions;
using GymApp.Models;

namespace GymApp.Services
{
    /// <summary>
    /// UNICA fuente de verdad del estado de membresia de un cliente.
    ///
    /// Antes esta regla estaba escrita 5 veces y se contradecia:
    ///   * ClienteService.ObtenerEstadoCliente  (badge del detalle)
    ///   * ClienteService.CalcularEstado       (badge de cada fila)
    ///   * ClienteService.AplicarFiltroEstado  (que filas devuelve la lista)
    ///   * ClienteService.ObtenerContadoresEstadosAsync (numeros de los tabs)
    ///   * MembresiasService.CalcularEstadoCliente (copiado, sin usar)
    ///
    /// El sintoma: los tabs sumaban 19 para 15 clientes (4 caian en dos tabs a la
    /// vez) y Karen tenia el badge "Vencido" pero no aparecia en el tab "Vencidos".
    ///
    /// Como el badge opera sobre datos ya cargados y el filtro tiene que traducirse
    /// a SQL, son DOS formas de ejecucion y no se puede compartir el mismo cuerpo de
    /// codigo. Lo que si se puede es que nazcan del mismo lugar y esten uno al lado
    /// del otro: cambiar uno sin el otro queda a la vista.
    ///
    /// La equivalencia entre ambas la valida la "tabla de verdad" (ver notas abajo).
    /// </summary>
    public static class EstadoMembresia
    {
        /// <summary>
        /// Dias desde que se vencio una membresia hasta que el cliente pasa de
        /// "Vencido" a "SinMembresia". Debe coincidir con DIAS_ES_NUEVO de
        /// ClienteService y con lo que mire el frontend.
        /// </summary>
        public const int DiasEsNuevo = 30;

        // =====================================================================
        // REGLA A - en memoria. Para badges: ya tenes las membresias cargadas.
        // =====================================================================

        /// <summary>
        /// El estado, a partir de los hechos crudos de un cliente.
        /// </summary>
        public static EstadosMembresia Resolver(bool tieneActiva, DateOnly? finUltima, DateOnly hoy)
        {
            // 1. Tiene membresia activa -> Activo. El flag manda, no la fecha:
            //    un cliente con Activa=true y FechaFin = hoy sigue Activo.
            if (tieneActiva)
                return EstadosMembresia.Activo;

            // 2. Nunca tuvo membresia -> SinMembresia.
            if (finUltima is null)
                return EstadosMembresia.SinMembresia;

            // 3. La ultima vencio hace mas de DiasEsNuevo -> SinMembresia.
            if (hoy > finUltima.Value.AddDays(DiasEsNuevo))
                return EstadosMembresia.SinMembresia;

            // 4. La tuvo y vencio recientemente -> Vencido (cliente recuperable).
            return EstadosMembresia.Vencido;
        }

        /// <summary>
        /// Igual que <see cref="Resolver(bool, DateOnly?, DateOnly)"/>, pero sobre
        /// un cliente ya materializado con sus membresias cargadas.
        /// </summary>
        public static EstadosMembresia Resolver(Cliente cliente, DateOnly hoy)
        {
            bool tieneActiva = cliente.Membresias.Any(m => m.Activa);
            DateOnly? finUltima = cliente.Membresias.Count == 0
                ? null
                : cliente.Membresias.Max(m => (DateOnly?)m.FechaFin);

            return Resolver(tieneActiva, finUltima, hoy);
        }

        // =====================================================================
        // REGLA B - expression tree, se traduce a SQL.
        // Para: Where (filtro y contadores) y OrderBy (ordenar la lista).
        // =====================================================================

        /// <summary>
        /// ESPEJO de <see cref="Resolver(bool, DateOnly?, DateOnly)"/>.
        ///
        /// Si cambia uno, tiene que cambiar el otro. Por eso estan en el mismo
        /// archivo: no hay forma de que se separen sin que se vea en el diff.
        ///
        /// Equivalencia (verificada contra los datos reales):
        ///   Any(FechaFin &gt;= limite)  &lt;=&gt;  max(FechaFin) &gt;= hoy - 30
        ///                                  &lt;=&gt;  NOT (hoy &gt; max + 30)
        /// Con limite = hoy - DiasEsNuevo. Si no hay membresias, Any da false
        /// y cae en SinMembresia, igual que finUltima == null en Resolver.
        /// </summary>
        public static Expression<Func<Cliente, EstadosMembresia>> Selector(DateOnly hoy)
        {
            DateOnly limite = hoy.AddDays(-DiasEsNuevo);

            return c => c.Membresias.Any(m => m.Activa)
                ? EstadosMembresia.Activo
                : (c.Membresias.Any(m => m.FechaFin >= limite)
                    ? EstadosMembresia.Vencido
                    : EstadosMembresia.SinMembresia);
        }

        /// <summary>
        /// Filtra por estado usando la MISMA expresion que usa el ordenamiento.
        ///
        /// Este metodo lo usan el filtro de la lista y los contadores de los tabs,
        /// asi que tab y filas no pueden discrepar: son el mismo codigo.
        /// </summary>
        public static IQueryable<Cliente> DondeEs(this IQueryable<Cliente> query, EstadosMembresia estado, DateOnly hoy)
        {
            Expression<Func<Cliente, EstadosMembresia>> sel = Selector(hoy);

            // Reutilizo el mismo parametro y el mismo cuerpo del Selector, y solo
            // agrego la comparacion contra el estado pedido. No hay Invoke ni
            // reescritura manual: es la expresion literal del Selector.
            LambdaExpression predicado = Expression.Lambda<Func<Cliente, bool>>(
                Expression.Equal(sel.Body, Expression.Constant(estado, typeof(EstadosMembresia))),
                sel.Parameters[0]);

            return query.Where((Expression<Func<Cliente, bool>>)predicado);
        }

        /// <summary>
        /// Ordena por estado en SQL. Antes esto era
        /// <c>OrderBy(c =&gt; CalcularEstado(c.Id))</c>, que EF no podia traducir y
        /// reventaba con 500 al ordenar por la columna "Estado".
        /// </summary>
        public static IOrderedQueryable<Cliente> OrdenarPorEstado(this IQueryable<Cliente> query, DateOnly hoy)
            => query.OrderBy(Selector(hoy));
    }
}
