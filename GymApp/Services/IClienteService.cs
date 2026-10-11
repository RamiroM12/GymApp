using GymApp.DTOs.ClientesDtos;
using GymApp.DTOs;
using GymApp.Models;

namespace GymApp.Services
{
    public interface IClienteService
    {
        Task<List<ClienteDto>> GetAllAsync();
        Task<ClienteDto?> GetByIdAsync(int id);
        Task<EstadosMembresia> ObtenerEstadoCliente(int id);
        Task<ClienteDto> CreateAsync(CreateClienteDto cliente);
        Task UpdateAsync(UpdateClienteDto cliente, int id);
        Task DesactivateAsync(int id);

        Task ActivateAsync(int id);

        // Nuevos métodos para gestión de socios
        Task<PagedResult<SocioListDto>> ObtenerSociosAsync(
            int page = 1, int pageSize = 20,
            string orderBy = "Nombre", string orderDir = "asc",
            string search = "", string filtroEstado = "Todos",
            bool filtroVenceProximo = false, bool filtroNuevos = false);

        Task<ContadoresEstadosDto> ObtenerContadoresEstadosAsync();
    }

    public class ContadoresEstadosDto
    {
        public int Todos { get; set; }
        public int Activos { get; set; }
        public int Vencidos { get; set; }
        public int SinMembresia { get; set; }
    }
}
