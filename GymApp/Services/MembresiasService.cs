using GymApp.Data;
using GymApp.DTOs.MembresiaDtos;
using GymApp.Models;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace GymApp.Services
{
    public class MembresiasService : IMembresiasService
    {
        /// <summary>
        /// Fecha de negocio como fecha de CALENDARIO local (ver FechaNegocio en
        /// ClienteService). FechaInicio/FechaFin son DateOnly: no usar UtcNow.
        /// </summary>
        private static DateOnly FechaNegocio => DateOnly.FromDateTime(DateTime.Now);

        private readonly GymAppDbContext _context;

        public MembresiasService(GymAppDbContext context)
        {
            _context = context;
        }

        public async Task<List<MembresiaDto>> GetAllFromAsync()
        {
            var membresias = await _context.Membresias
                .Include(m => m.Cliente)
                .Include(m => m.TipoMembresia)
                .ToListAsync();

            if (membresias == null)
                throw new Exception("No se encontraron membresias");

            if (DeactivateExpiredMembresias(membresias))
                await _context.SaveChangesAsync();

            return membresias.Select(m => new MembresiaDto
            {
                Id = m.Id,
                ClienteId = m.ClienteId,
                ClienteNombre = m.Cliente != null ? $"{m.Cliente.Nombre} {m.Cliente.Apellido}" : string.Empty,
                ClienteDni = m.Cliente?.Dni,
                TipoMembresiaId = m.TipoMembresiaId,
                TipoMembresiaNombre = m.TipoMembresia?.Nombre ?? string.Empty,
                DuracionDias = m.TipoMembresia?.DuracionDias ?? 0,
                Precio = m.TipoMembresia?.Precio ?? 0,
                FechaInicio = m.FechaInicio,
                FechaFin = m.FechaFin,
                Activa = m.Activa
            }).ToList();
        }

        public async Task<List<MembresiaDto>> GetAllFromClienteAsync(int clienteId)
        {
            var membresias = await _context.Membresias
                .Include(m => m.TipoMembresia)
                .Where(m => m.ClienteId == clienteId)
                .ToListAsync();

            if (DeactivateExpiredMembresias(membresias))
                await _context.SaveChangesAsync();

            return membresias.Select(m => new MembresiaDto
            {
                Id = m.Id,
                ClienteId = m.ClienteId,
                TipoMembresiaId = m.TipoMembresiaId,
                TipoMembresiaNombre = m.TipoMembresia?.Nombre ?? string.Empty,
                DuracionDias = m.TipoMembresia?.DuracionDias ?? 0,
                Precio = m.TipoMembresia?.Precio ?? 0,
                FechaInicio = m.FechaInicio,
                FechaFin = m.FechaFin,
                Activa = m.Activa
            }).ToList();
        }
        private bool DeactivateExpiredMembresias(List<Membresia> membresias)
        {
            var now = FechaNegocio;
            var changed = false;
            foreach (var m in membresias)
            {
                if (m.Activa && m.FechaFin < now)
                {
                    m.Activa = false;
                    changed = true;
                }
            }
            return changed;
        }

        public async Task BuyMembresiaAsync(int clienteId, int tipoMembresiaId)
        {
            var tipoMem = await _context.TiposMembresia.FindAsync(tipoMembresiaId);
            var cliente = await _context.Clientes.FindAsync(clienteId);

            if (tipoMem == null)
                throw new Exception("Tipo de membresia no encontrado");

            if (cliente == null)
                throw new Exception("Cliente no encontrado");

            // Transicion atómica: desactivar la membresia anterior e insertar la
            // nueva. Sin esto, si el INSERT falla despues de desactivar, el
            // cliente queda SIN membresia activa. Y con el indice unico parcial
            // de la base, desactivar e insertar por separado es justo lo que
            // dispara la excepcion.
            await using var tx = await _context.Database.BeginTransactionAsync();

            // Membresia activa actual del cliente (deberia haber como maximo una:
            // lo garantiza UX_Membresias_UnaActivaPorCliente).
            var activaActual = await _context.Membresias
                .Where(m => m.ClienteId == clienteId && m.Activa)
                .OrderByDescending(m => m.FechaFin)
                .FirstOrDefaultAsync();

            // Acumula contra la vigente o arranca desde hoy si ya vencio.
            var (inicio, fin) = MembresiaFechas.Calcular(
                FechaNegocio,
                activaActual?.FechaFin,
                tipoMem.DuracionDias);

            // La anterior queda en el historial con Activa = false. No se borra.
            if (activaActual != null)
                activaActual.Activa = false;

            var membresia = new Membresia
            {
                ClienteId = clienteId,
                TipoMembresiaId = tipoMembresiaId,
                FechaInicio = inicio,
                FechaFin = fin,
                Activa = true
            };

            await _context.Membresias.AddAsync(membresia);

            try
            {
                await _context.SaveChangesAsync();
                await tx.CommitAsync();
            }
            catch (DbUpdateException ex) when (IndiceUnicoViolado(ex))
            {
                // Carrera: dos compras simultaneas para el mismo cliente.
                await tx.RollbackAsync();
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
        /// El indice unico parcial se viola con SQLSTATE 23505 (unique_violation).
        /// Un DbUpdateException sin filtrar llegaria al controller como 500.
        /// </summary>
        private static bool IndiceUnicoViolado(DbUpdateException ex)
            => ex.InnerException is PostgresException { SqlState: "23505" };

        public async Task DesactivateMembresiaAsync(int MembresiaId)
        {
            var membresia = await _context.Membresias.FindAsync(MembresiaId);

            if (membresia == null)
                throw new Exception("Membresia no encontrada");

            membresia.Activa = false;

            await _context.SaveChangesAsync();
        }

        public async Task ActivateMembresiaAsync(int MembresiaId)
        {
            var membresia = await _context.Membresias.FindAsync(MembresiaId);

            if (membresia == null)
                throw new Exception("Membresia no encontrada");

            // Reactivar a mano una membresia vieja mientras el cliente tiene otra
            // activa crearia dos activas. A diferencia de la compra (que es una
            // renovacion obvia y si tiene sentido), aqui la intencion es
            // ambigua: preferimos que alguien lo piense.
            var otraActiva = await _context.Membresias
                .Where(m => m.ClienteId == membresia.ClienteId
                         && m.Activa
                         && m.Id != MembresiaId)
                .OrderByDescending(m => m.FechaFin)
                .FirstOrDefaultAsync();

            if (otraActiva != null)
                throw new Exception(
                    $"El cliente ya tiene una membresia activa hasta el " +
                    $"{otraActiva.FechaFin:dd/MM/yyyy}. " +
                    $"Desactivala antes de activar esta.");

            membresia.Activa = true;

            try
            {
                await _context.SaveChangesAsync();
            }
            catch (DbUpdateException ex) when (IndiceUnicoViolado(ex))
            {
                throw new Exception(
                    "El cliente ya tiene una membresia activa. Recargá e intenta de nuevo.");
            }
        }

        /// <summary>
        /// Calcula el estado de la membresía de un cliente basándose en sus membranías
        ///
        /// NOTA: esta copia era identica a ClienteService.CalcularEstado salvo que
        /// el umbral 30 aca estaba hardcodeado en vez de usar la constante. Hoy
        /// solo delega en EstadoMembresia. Ademas no tiene llamadores: ningun
        /// archivo del proyecto lo invoca, solo su propia declaracion.
        /// </summary>
        /// <param name="clienteId">ID del cliente</param>
        /// <returns>Estado de la membresía</returns>
        public EstadosMembresia CalcularEstadoCliente(int clienteId)
        {
            var cliente = _context.Clientes
                .Include(c => c.Membresias)
                .FirstOrDefault(c => c.Id == clienteId);

            if (cliente == null)
                throw new Exception("Cliente no encontrado");

            return EstadoMembresia.Resolver(cliente, FechaNegocio);
        }
    }
}
