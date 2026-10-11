using GymApp.DTOs.ClientesDtos;
using GymApp.DTOs;
using GymApp.Services;
using Microsoft.AspNetCore.Mvc;
using GymApp.Models;

namespace GymApp.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class ClienteController : ControllerBase
    {
        private readonly IClienteService _clienteService;

        public ClienteController(IClienteService clienteService)
        {
            _clienteService = clienteService;
        }

        // Nuevo endpoint: GET api/clientes/{id}/estado
        [HttpGet("GetEstado/{id}")]
        public async Task<ActionResult<EstadosMembresia>> GetEstado(int id)
        {
            var estado = await _clienteService.ObtenerEstadoCliente(id);
            return Ok(estado);
        }

        // get all clientes
        [HttpGet("GetAll")]
        public async Task<ActionResult<List<ClienteDto>>> GetAll()
        {
            var clientes = await _clienteService.GetAllAsync();

            return Ok(clientes);
        }

        // get cliente by id
        [HttpGet("GetById/{id}")]
        public async Task<IActionResult> GetById(int id)
        {
            var cliente = await _clienteService.GetByIdAsync(id);

            if (cliente == null)
                return NotFound();

            return Ok(cliente);
        }

        // GET api/Cliente/ObtenerSocios - Lista paginada de socios con filtros
        [HttpGet("ObtenerSocios")]
        public async Task<ActionResult<PagedResult<SocioListDto>>> ObtenerSocios(
            int page = 1, int pageSize = 20,
            string orderBy = "Nombre", string orderDir = "asc",
            string search = "", string filtroEstado = "Todos",
            bool filtroVenceProximo = false, bool filtroNuevos = false)
        {
            var result = await _clienteService.ObtenerSociosAsync(
                page, pageSize, orderBy, orderDir, search, filtroEstado, filtroVenceProximo, filtroNuevos);
            
            // Agregar contadores para las pestañas
            var contadores = await _clienteService.ObtenerContadoresEstadosAsync();
            
            return Ok(new
            {
                Items = result.Items,
                TotalRegistros = result.TotalRegistros,
                Page = result.Page,
                PageSize = result.PageSize,
                contadores = new
                {
                    todos = contadores.Todos,
                    activos = contadores.Activos,
                    vencidos = contadores.Vencidos,
                    sinMembresia = contadores.SinMembresia
                }
            });
        }

        [HttpPost("CreateCliente")]
        public async Task<IActionResult> Create(CreateClienteDto clienteDto)
        {
            try
            {
                var cliente = await _clienteService.CreateAsync(clienteDto);
                return CreatedAtAction(nameof(GetById), new { id = cliente.Id }, cliente);
            }
            catch (Exception ex)
            {
                return BadRequest(ex.Message);
            }
        }

        [HttpPut("UpdateCliente/{id}")]
        public async Task<IActionResult> Update(int id, UpdateClienteDto clienteDto)
        {
            try
            {
                await _clienteService.UpdateAsync(clienteDto, id);
                return NoContent();
            }
            catch (Exception ex)
            {
                return BadRequest(ex.Message);
            }
        }

        [HttpPut("DesactivateCliente/{id}")]
        public async Task<IActionResult> Desactivate(int id)
        {
            try
            {
                await _clienteService.DesactivateAsync(id);
                return NoContent();
            }
            catch (Exception ex)
            {
                return BadRequest(ex.Message);
            }
        }

        [HttpPut("ActivateCliente/{id}")]
        public async Task<IActionResult> Activate(int id)
        {
            try
            {
                await _clienteService.ActivateAsync(id);
                return NoContent();
            }
            catch (Exception ex)
            {
                return BadRequest(ex.Message);
            }
        }
    }
}