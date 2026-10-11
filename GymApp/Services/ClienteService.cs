using GymApp.Data;
using GymApp.DTOs.ClientesDtos;
using GymApp.DTOs;
using GymApp.Models;
using Microsoft.EntityFrameworkCore;

namespace GymApp.Services
{
    public class ClienteService : IClienteService
    {
        /// <summary>
        /// Días de margen para considerar una membresía "por vencer".
        /// Debe coincidir con DIAS_POR_VENCER en el frontend
        /// (features/socios/utils/formatters.ts) o los contadores de la UI
        /// no coinciden con el filtro del backend.
        /// </summary>
        public const int DIAS_VENCE_PROXIMO = 3;

        /// <summary>
        /// Días desde el inicio para considerar un cliente "nuevo".
        ///
        /// Es el MISMO umbral que separa "Vencido" de "SinMembresia", asi que
        /// vive en EstadoMembresia y de aca solo se reexpone para no romper
        /// los llamados existentes.
        /// </summary>
        public const int DIAS_ES_NUEVO = EstadoMembresia.DiasEsNuevo;

        /// <summary>
        /// Fecha de negocio del sistema como fecha de CALENDARIO local.
        ///
        /// NO usar DateTime.UtcNow ni DateTime.UtcNow.Date para comparar
        /// contra FechaFin/FechaInicio: en Argentina (UTC-3) entre las 21:00 y
        /// las 24:00 locales, UtcNow ya rolls over al día siguiente y todos los
        /// límites se corren un día. FechaFin/FechaInicio son DateOnly, así que
        /// el único tipo con el que se pueden comparar sin ambigüedad es DateOnly.
        /// </summary>
        private static DateOnly FechaNegocio => DateOnly.FromDateTime(DateTime.Now);

        private readonly GymAppDbContext _context;

        public ClienteService(GymAppDbContext context)
        {
            _context = context;
        }

        public async Task<ClienteDto> CreateAsync(CreateClienteDto clienteDto)
        {
            var exist = await _context.Clientes.AnyAsync(c => c.Email.ToLower() == clienteDto.Email.ToLower());

            if (exist)
                throw new Exception("Ya existe un cliente con el mismo email");

            var cliente = new Cliente
            {
                Nombre = clienteDto.Nombre,
                Apellido = clienteDto.Apellido,
                Dni = clienteDto.Dni ?? string.Empty,
                Telefono = clienteDto.Telefono,
                Email = clienteDto.Email,
                FechaRegistro = DateTime.UtcNow,
                Activo = true
            };

            _context.Clientes.Add(cliente);
            await _context.SaveChangesAsync();

            return new ClienteDto
            {
                Id = cliente.Id,
                Nombre = cliente.Nombre,
                Apellido = cliente.Apellido,
                Dni = cliente.Dni,
                Email = cliente.Email,
                Telefono = cliente.Telefono,
                FechaRegistro = cliente.FechaRegistro,
                Activo = cliente.Activo
            };
        }

        public async Task DesactivateAsync(int id)
        {
            var cliente = await _context.Clientes.FindAsync(id);

            if (cliente == null)
                throw new Exception("Cliente no encontrado");

            cliente.Activo = false;

            await _context.SaveChangesAsync();
        }

        public async Task<List<ClienteDto>> GetAllAsync()
        {
            var clientes = await _context.Clientes
                .AsNoTracking()
                .ToListAsync();

            return clientes.Select(c => new ClienteDto
            {
                Id = c.Id,
                Nombre = c.Nombre,
                Apellido = c.Apellido,
                Dni = c.Dni,
                Email = c.Email,
                Telefono = c.Telefono,
                FechaRegistro = c.FechaRegistro,
                Activo = c.Activo
            }).ToList();
        }


        public async Task<ClienteDto?> GetByIdAsync(int id)
        {
            var cliente = await _context.Clientes
                .AsNoTracking()
                .FirstOrDefaultAsync(c => c.Id == id);

            if (cliente == null)
                return null;

            return new ClienteDto
            {
                Id = cliente.Id,
                Nombre = cliente.Nombre,
                Apellido = cliente.Apellido,
                Dni = cliente.Dni,
                Email = cliente.Email,
                Telefono = cliente.Telefono,
                FechaRegistro = cliente.FechaRegistro,
                Activo = cliente.Activo
            };
        }

        public async Task UpdateAsync(UpdateClienteDto clientedto, int id)
        {
            var cliente = await _context.Clientes.FindAsync(id);

            if (cliente == null)
                throw new Exception("Cliente no encontrado");

            if (cliente.Email.ToLower() != clientedto.Email.ToLower())
            {
                var exist = await _context.Clientes.AnyAsync(c => c.Email.ToLower() == clientedto.Email.ToLower());
                if (exist)
                    throw new Exception("Ya existe un cliente con el mismo email");
            }

            cliente.Nombre = clientedto.Nombre;
            cliente.Apellido = clientedto.Apellido;
            cliente.Dni = clientedto.Dni ?? string.Empty;
            cliente.Telefono = clientedto.Telefono;
            cliente.Email = clientedto.Email;

            await _context.SaveChangesAsync();
        }

        public async Task ActivateAsync(int id)
        {
            var cliente = await _context.Clientes.FindAsync(id);

            if (cliente == null)
                throw new Exception("Cliente no encontrado");

            cliente.Activo = true;

            await _context.SaveChangesAsync();
        }

        /// <summary>
        /// Obtiene el estado de la membresía de un cliente
        /// </summary>
        /// <param name="clienteId">ID del cliente</param>
        /// <returns>Estado de la membresía</returns>
        public async Task<EstadosMembresia> ObtenerEstadoCliente(int clienteId)
        {
            var cliente = await _context.Clientes
                .Include(c => c.Membresias)
                .FirstOrDefaultAsync(c => c.Id == clienteId);

            if (cliente == null)
                throw new Exception("Cliente no encontrado");

            // La regla vive en EstadoMembresia.Resolver. No se duplica aca: esta
            // misma logica estaba escrita cinco veces en el codebase.
            return EstadoMembresia.Resolver(cliente, FechaNegocio);
        }

        /// <summary>
        /// Obtiene una lista paginada de socios con estado y filtros
        /// </summary>
        /// <param name="page">Número de página (empuja a partir de 1)</param>
        /// <param name="pageSize">Cantidad de registros por página</param>
        /// <param name="orderBy">Campo por el cual ordenar (Nombre, Apellido, Dni, FechaVencimiento, Estado)</param>
        /// <param name="orderDir">Dirección del orden (asc o desc)</param>
        /// <param name="search">Término de búsqueda (aplica sobre Nombre, Apellido, Dni, Email)</param>
        /// <param name="filtroEstado">Filtrar por estado (Todos, Activo, Vencido, SinMembresia)</param>
        /// <param name="filtroVenceProximo">Filtrar socios que vencen dentro de DIAS_VENCE_PROXIMO (3) días</param>
        /// <param name="filtroNuevos">Filtrar socios nuevos (membresía activa hace menos de 30 días)</param>
        /// <returns>Resultado paginado con socios y contadores</returns>
        public async Task<PagedResult<SocioListDto>> ObtenerSociosAsync(
            int page = 1, int pageSize = 20,
            string orderBy = "Nombre", string orderDir = "asc",
            string search = "", string filtroEstado = "Todos",
            bool filtroVenceProximo = false, bool filtroNuevos = false)
        {
            // Base query con inclusión de membranías
            var query = _context.Clientes
                .Include(c => c.Membresias)
                // Sin este ThenInclude, m.TipoMembresia queda null SIEMPRE y la
                // columna "Plan" del listado mostraba "Sin plan" para todos los
                // clientes, aunque el TipoMembresiaId estuviera bien poblado.
                .ThenInclude(m => m.TipoMembresia)
                .Where(c => c.Activo) // Solo clientes activos en el sistema
                .AsQueryable();

            // Aplicar filtro de estado
            query = AplicarFiltroEstado(query, filtroEstado);

            // Aplicar filtro de vencimiento próximo
            if (filtroVenceProximo)
            {
                var fechaLimite = FechaNegocio.AddDays(DIAS_VENCE_PROXIMO);
                query = query.Where(c => c.Membresias.Any(m => m.Activa && m.FechaFin <= fechaLimite));
            }

            // Aplicar filtro de nuevos
            if (filtroNuevos)
            {
                var fechaCortes = FechaNegocio.AddMonths(-1);
                query = query.Where(c => c.Membresias.Any(m => m.Activa && m.FechaInicio >= fechaCortes));
            }

            // Aplicar búsqueda
            if (!string.IsNullOrWhiteSpace(search))
            {
                search = search.Trim().ToLower();
                query = query.Where(c =>
                    (c.Nombre + " " + c.Apellido).ToLower().Contains(search) ||
                    c.Dni.ToLower().Contains(search) ||
                    c.Email.ToLower().Contains(search));
            }

            // Contador total antes de paginación
            int totalRegistros = await query.CountAsync();

            // Aplicar ordenamiento
            query = orderBy switch
            {
                "Nombre" => orderDir == "desc" ? query.OrderByDescending(c => c.Nombre) : query.OrderBy(c => c.Nombre),
                "Apellido" => orderDir == "desc" ? query.OrderByDescending(c => c.Apellido) : query.OrderBy(c => c.Apellido),
                "Dni" => orderDir == "desc" ? query.OrderByDescending(c => c.Dni) : query.OrderBy(c => c.Dni),
                "FechaVencimiento" => orderDir == "desc" ? query.OrderByDescending(c => c.Membresias.Max(m => m.FechaFin)) : query.OrderBy(c => c.Membresias.Max(m => m.FechaFin)),
                // Antes: OrderBy(c => CalcularEstado(c.Id)). EF no puede traducir
                // un metodo propio, asi que ordenar por la columna "Estado"
                // reventaba con 500. Ahora es una expression traducible a SQL.
                "Estado" => orderDir == "desc" ? query.OrderByDescending(EstadoMembresia.Selector(FechaNegocio)) : query.OrderBy(EstadoMembresia.Selector(FechaNegocio)),
                _ => query.OrderBy(c => c.Nombre) // Default
            };

            // Paginación: Skip y Take
            var items = await query
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync();

            // Proyectar a SocioListDto
            var socios = items.Select(c => new SocioListDto
            {
                Id = c.Id,
                NombreCompleto = $"{c.Nombre} {c.Apellido}",
                Dni = c.Dni,
                PlanNombre = c.Membresias
                    .Where(m => m.Activa)
                    .OrderByDescending(m => m.FechaInicio)
                    .Select(m => m.TipoMembresia?.Nombre)
                    .FirstOrDefault() ?? "Sin plan",
                FechaVencimiento = c.Membresias.Any()
                    ? c.Membresias.Max(m => m.FechaFin)
                    : DateOnly.MinValue,
                // Antes: CalcularEstado(c.Id), que cargaba el cliente OTRA vez por
                // cada fila -> 20 queries extra por pagina. Las membresias ya
                // vienen con el Include de arriba, asi que esto es memoria pura.
                Estado = EstadoMembresia.Resolver(c, FechaNegocio),
                VenceProximo3Dias = c.Membresias.Any(m => m.Activa && m.FechaFin <= FechaNegocio.AddDays(DIAS_VENCE_PROXIMO)),
                EsNuevo = c.Membresias.Any(m => m.Activa && m.FechaInicio >= FechaNegocio.AddMonths(-1))
            }).ToList();

            // Retornar resultado paginado
            return new PagedResult<SocioListDto>
            {
                Items = socios,
                TotalRegistros = totalRegistros,
                Page = page,
                PageSize = pageSize
            };
        }

        /// <summary>
        /// Aplica el filtro de estado a la consulta.
        ///
        /// Delega en EstadoMembresia.DondeEs, que es EXACTAMENTE el predicado que
        /// usan los contadores de los tabs. Antes eran dos implementaciones que se
        /// contradecian: 4 clientes caian en dos tabs a la vez (por eso los tabs
        /// sumaban 19 para 15 clientes) y Karen tenia badge "Vencido" pero no
        /// aparecia en el tab "Vencidos".
        ///
        /// "Pausado" se saco del filtro: el enum lo tiene pero ninguna funcion de
        /// estado lo devuelve, la UI no lo ofrece, y su definicion anterior
        /// (tiene alguna membresia inactiva) metia a un cliente ACTIVO en ese tab.
        /// Si algun dia se define de verdad, va a EstadoMembresia.
        /// </summary>
        private IQueryable<Cliente> AplicarFiltroEstado(IQueryable<Cliente> query, string filtroEstado)
        {
            // "Todos" (y el valor por defecto del parametro) no filtra.
            if (string.IsNullOrWhiteSpace(filtroEstado) || filtroEstado == "Todos")
                return query;

            EstadosMembresia? estado = filtroEstado switch
            {
                "Activo"       => EstadosMembresia.Activo,
                "Vencido"      => EstadosMembresia.Vencido,
                "SinMembresia" => EstadosMembresia.SinMembresia,
                _              => null // Pausado y cualquier valor sin definicion
            };

            // Estado sin definicion -> lista vacia. Prefiero no devolver nada a
            // devolver TODO disfrazado de filtro, que seria mentir en silencio.
            return estado is null
                ? query.Where(_ => false)
                : query.DondeEs(estado.Value, FechaNegocio);
        }

        /// <summary>
        /// Calcula el estado de la membresía de un cliente
        /// </summary>
        /// <param name="clienteId">ID del cliente</param>
        /// <returns>Estado de la membresía</returns>
        public EstadosMembresia CalcularEstado(int clienteId)
        {
            var cliente = _context.Clientes
                .Include(c => c.Membresias)
                .FirstOrDefault(c => c.Id == clienteId);

            if (cliente == null)
                throw new Exception("Cliente no encontrado");

            return EstadoMembresia.Resolver(cliente, FechaNegocio);
        }

        /// <summary>
        /// Obtiene los contadores de socios por estado.
        ///
        /// La base es IDENTICA a la de ObtenerSociosAsync (Where(c => c.Activo)),
        /// y cada contador usa DondeEs: el mismo predicado que usa el filtro.
        /// El numero del tab y las filas que devuelve ese tab pasan a ser la misma
        /// pregunta ejecutada dos veces, no dos implementaciones distintas.
        /// </summary>
        public async Task<ContadoresEstadosDto> ObtenerContadoresEstadosAsync()
        {
            var baseQuery = _context.Clientes.Where(c => c.Activo);

            return new ContadoresEstadosDto
            {
                Todos        = await baseQuery.CountAsync(),
                Activos      = await baseQuery.DondeEs(EstadosMembresia.Activo,       FechaNegocio).CountAsync(),
                Vencidos     = await baseQuery.DondeEs(EstadosMembresia.Vencido,      FechaNegocio).CountAsync(),
                SinMembresia = await baseQuery.DondeEs(EstadosMembresia.SinMembresia, FechaNegocio).CountAsync()
            };
        }
    }
}