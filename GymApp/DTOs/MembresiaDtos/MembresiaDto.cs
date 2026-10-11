using System.ComponentModel.DataAnnotations;

namespace GymApp.DTOs.MembresiaDtos
{
    public class MembresiaDto
    {
        public int Id { get; set; }
        public int ClienteId { get; set; }

        public string ClienteNombre { get; set; } = string.Empty;
        public string? ClienteDni { get; set; }

        public int TipoMembresiaId { get; set; }
        public string TipoMembresiaNombre { get; set; } = string.Empty;
        public int DuracionDias { get; set; }
        public decimal Precio { get; set; }

        public DateOnly FechaInicio { get; set; }

        public DateOnly FechaFin { get; set; }

        public bool Activa { get; set; } = true;
    }
}