using System.ComponentModel.DataAnnotations;
using GymApp.Models;

namespace GymApp.DTOs.ClientesDtos
{
    public class SocioListDto
    {
        public int Id { get; set; }

        public string NombreCompleto { get; set; } = string.Empty;

        public string Dni { get; set; } = string.Empty;

        public string PlanNombre { get; set; } = string.Empty;

        public DateOnly FechaVencimiento { get; set; }

        public EstadosMembresia Estado { get; set; }

        public bool VenceProximo3Dias { get; set; }

        public bool EsNuevo { get; set; }
    }
}