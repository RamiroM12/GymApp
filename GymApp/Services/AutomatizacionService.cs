using GymApp.Data;
using GymApp.DTOs.AutomatizacionDtos;
using GymApp.Models;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace GymApp.Services
{
    public class AutomatizacionService : IAutomatizacionService
    {
        /// <summary>
        /// Fecha de negocio como fecha de CALENDARIO local (ver FechaNegocio en
        /// ClienteService). FechaInicio/FechaFin son DateOnly: no usar UtcNow.
        /// </summary>
        private static DateOnly FechaNegocio => DateOnly.FromDateTime(DateTime.Now);

        private readonly GymAppDbContext _context;

        public AutomatizacionService(GymAppDbContext context)
        {
            _context = context;
        }

        public async Task<ResultadoClienteMembresiaDto> CrearClienteConMembresiaAsync(CrearClienteConMembresiaDto dto)
        {
            // Validar que el tipo de membresía exista
            var tipoMembresia = await _context.TiposMembresia
                .FirstOrDefaultAsync(t => t.Id == dto.TipoMembresiaId);

            if (tipoMembresia == null)
                throw new Exception("El tipo de membresía no existe");

            // Validar que el método de pago exista
            var metodoPago = await _context.MetodosPago
                .FirstOrDefaultAsync(m => m.Id == dto.MetodoPagoId);

            if (metodoPago == null)
                throw new Exception("El método de pago no existe");

            // Validar que no exista un cliente con el mismo email (case-insensitive)
            var existingCliente = await _context.Clientes
                .FirstOrDefaultAsync(c => c.Email.ToLower() == dto.Email.ToLower());

            if (existingCliente != null)
                throw new Exception("Ya existe un cliente con el mismo email");

            // Crear el cliente
            var cliente = new Cliente
            {
                Nombre = dto.Nombre,
                Apellido = dto.Apellido,
                Dni = dto.Dni ?? string.Empty,
                Telefono = dto.Telefono,
                Email = dto.Email,
                FechaRegistro = DateTime.UtcNow,
                Activo = true
            };

            _context.Clientes.Add(cliente);
            await _context.SaveChangesAsync();

            // Crear la membresía
            var membresia = new Membresia
            {
                ClienteId = cliente.Id,
                TipoMembresiaId = dto.TipoMembresiaId,
                FechaInicio = FechaNegocio,
                FechaFin = FechaNegocio.AddDays(tipoMembresia.DuracionDias),
                Activa = true
            };

            _context.Membresias.Add(membresia);
            await _context.SaveChangesAsync();

            // Crear el pago
            var pago = new Pago
            {
                ClienteId = cliente.Id,
                MembresiaId = membresia.Id,
                MetodoPagoId = dto.MetodoPagoId,
                FechaPago = DateTime.UtcNow,
                Monto = tipoMembresia.Precio,
                Descripcion = $"Pago de membresía {tipoMembresia.Nombre} - {metodoPago.Nombre}",
                Estado = "Completado"
            };

            _context.Pagos.Add(pago);
            await _context.SaveChangesAsync();

            // Retornar el resultado
            return new ResultadoClienteMembresiaDto
            {
                ClienteId = cliente.Id,
                ClienteNombre = $"{cliente.Nombre} {cliente.Apellido}",
                ClienteEmail = cliente.Email,
                MembresiaId = membresia.Id,
                TipoMembresia = tipoMembresia.Nombre,
                FechaInicio = membresia.FechaInicio,
                FechaFin = membresia.FechaFin,
                PagoId = pago.Id,
                Monto = pago.Monto,
                MetodoPago = metodoPago.Nombre,
                Descripcion = pago.Descripcion
            };
        }

        public async Task<ResultadoCompraMembresiaDto> ComprarMembresiaAsync(ComprarMembresiaDto dto)
        {
            var requestId = string.IsNullOrWhiteSpace(dto.RequestId)
                ? null
                : dto.RequestId!.Trim();

            // Una sola transicion atomica: desactivar la membresia anterior, insertar
            // la nueva y registrar el pago. Sin esto, si algo falla a mitad de camino
            // el cliente queda sin membresia activa o con un pago sin membresia.
            await using var tx = await _context.Database.BeginTransactionAsync();

            try
            {
                if (requestId is not null)
                {
                    // IDEMPOTENCIA.
                    //
                    // El lock consultivo serializa los requests que comparten clave.
                    // Sin el, dos requests identicos que llegan juntos no se ven
                    // entre si hasta que uno commitea: el perdedor recibe 23505 y al
                    // ir a buscar el pago ganador todavia no lo encuentra porque esta
                    // sin commitear, asi que terminaba tirando un 400 al usuario en
                    // vez de devolverle la compra ya realizada. Eso se vio con 6
                    // requests simultaneos: 3 cobraban bien y 3 comian 400.
                    await _context.Database.ExecuteSqlInterpolatedAsync(
                        $"SELECT pg_advisory_xact_lock(hashtext({requestId})::bigint)");

                    var previa = await BuscarPagoPorRequestIdAsync(requestId);

                    if (previa is not null)
                    {
                        // Una RequestId es opaca: no puede devolver el resultado de
                        // otra compra ajena.
                        if (previa.ClienteId != dto.ClienteId)
                            throw new Exception(
                                "La clave de idempotencia no corresponde a este cliente.");

                        await tx.CommitAsync();
                        return ConstruirResultado(previa, yaRegistrada: true);
                    }
                }

                // Validar que el cliente exista
                var cliente = await _context.Clientes
                    .FirstOrDefaultAsync(c => c.Id == dto.ClienteId);

            if (cliente == null)
                throw new Exception("El cliente no existe");

            // Validar que el tipo de membresía exista
            var tipoMembresia = await _context.TiposMembresia
                .FirstOrDefaultAsync(t => t.Id == dto.TipoMembresiaId);

            if (tipoMembresia == null)
                throw new Exception("El tipo de membresía no existe");

            // Validar que el método de pago exista
            var metodoPago = await _context.MetodosPago
                .FirstOrDefaultAsync(m => m.Id == dto.MetodoPagoId);

            if (metodoPago == null)
                    throw new Exception("El método de pago no existe");

                var activaActual = await _context.Membresias
                    .Where(m => m.ClienteId == dto.ClienteId && m.Activa)
                    .OrderByDescending(m => m.FechaFin)
                    .FirstOrDefaultAsync();

                // Renovacion: los dias que le quedaban no se pierden, el nuevo
                // periodo se empalma con el anterior. Ver MembresiaFechas.Calcular.
                var (inicio, fin) = MembresiaFechas.Calcular(
                    FechaNegocio,
                    activaActual?.FechaFin,
                    tipoMembresia.DuracionDias);

                // La anterior queda en el historial con Activa = false. No se borra.
                if (activaActual != null)
                    activaActual.Activa = false;

                // Crear la membresía
                var membresia = new Membresia
                {
                    ClienteId = dto.ClienteId,
                    TipoMembresiaId = dto.TipoMembresiaId,
                    FechaInicio = inicio,
                    FechaFin = fin,
                    Activa = true
                };

                _context.Membresias.Add(membresia);
                await _context.SaveChangesAsync();

                // Crear el pago
                var pago = new Pago
                {
                    ClienteId = dto.ClienteId,
                    MembresiaId = membresia.Id,
                    MetodoPagoId = dto.MetodoPagoId,
                    FechaPago = DateTime.UtcNow,
                    Monto = tipoMembresia.Precio,
                    Descripcion = $"Pago de membresía {tipoMembresia.Nombre} - {metodoPago.Nombre}",
                    Estado = "Completado",
                    RequestId = requestId
                };

                _context.Pagos.Add(pago);
                await _context.SaveChangesAsync();

                await tx.CommitAsync();

                // ConstruirResultado lee las navegaciones, asi que se las
                // enganchamos a mano. En el camino de replay llegan por los Include
                // de BuscarPagoPorRequestIdAsync; aca todavia no estan cargadas.
                pago.Cliente = cliente;
                pago.MetodoPago = metodoPago;
                pago.Membresia = membresia;
                membresia.TipoMembresia = tipoMembresia;

                return ConstruirResultado(pago, yaRegistrada: false);
            }
            catch (DbUpdateException ex) when (ex.InnerException is PostgresException { SqlState: "23505" } pgEx)
            {
                // El lock consultivo ya evita la carrera entre requests identicos, asi
                // que llegar aca significa casi siempre dos compras DISTINTAS del
                // mismo cliente a la vez, que no es un reintento y no tiene resultado
                // previo que devolver.
                //
                // Se deja el manejo de UX_Pagos_RequestId_Idempotencia igual, como
                // red de seguridad por si el lock llegara a fallar (pool de
                // conexiones reusado con transaction en estado raro, etc).
                await tx.RollbackAsync();

                if (pgEx.ConstraintName == "UX_Pagos_RequestId_Idempotencia"
                    && requestId is not null)
                {
                    var ganador = await BuscarPagoPorRequestIdAsync(requestId);

                    if (ganador is not null && ganador.ClienteId == dto.ClienteId)
                        return ConstruirResultado(ganador, yaRegistrada: true);
                }

                throw new Exception(
                    "El cliente ya tiene una membresia activa. Recargá e intenta de nuevo.");
            }
            catch
            {
                await tx.RollbackAsync();
                throw;
            }
        }

        /// <summary>
        /// Busca el pago de una RequestId, con las relaciones necesarias para
        /// reconstruir la respuesta. El filtro por ClienteId NO va aqui a
        /// proposito: el chequeo de seguridad lo hace el llamador, que necesita
        /// distinguir "no existe" de "existe pero es de otro cliente".
        /// </summary>
        private Task<Pago?> BuscarPagoPorRequestIdAsync(string requestId)
            => _context.Pagos
                .Include(p => p.Membresia).ThenInclude(m => m.TipoMembresia)
                .Include(p => p.MetodoPago)
                .Include(p => p.Cliente)
                .FirstOrDefaultAsync(p => p.RequestId == requestId);

        /// <summary>
        /// Reconstruye la respuesta de compra a partir de un pago ya existente, para
        /// que un reintento reciba EXACTAMENTE la misma respuesta que el primer
        /// request. El frontend no puede distinguir entonces un reintento de una
        /// compra nueva, que es justamente lo que se busca.
        /// </summary>
        private static ResultadoCompraMembresiaDto ConstruirResultado(
            Pago pago,
            bool yaRegistrada)
            => new ResultadoCompraMembresiaDto
            {
                MembresiaId = pago.MembresiaId,
                ClienteId = pago.ClienteId,
                ClienteNombre = $"{pago.Cliente.Nombre} {pago.Cliente.Apellido}",
                TipoMembresia = pago.Membresia.TipoMembresia.Nombre,
                FechaInicio = pago.Membresia.FechaInicio,
                FechaFin = pago.Membresia.FechaFin,
                PagoId = pago.Id,
                Monto = pago.Monto,
                MetodoPago = pago.MetodoPago.Nombre,
                Descripcion = pago.Descripcion,
                YaRegistrada = yaRegistrada
            };
    }
}