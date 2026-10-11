using System.ComponentModel.DataAnnotations;

namespace GymApp.Models
{
    public class Membresia
    {
        public int Id { get; set; }

        [Required]
        public int ClienteId { get; set; }

        [Required]
        public int TipoMembresiaId { get; set; }

        [Required]
        /// Fecha de inicio como fecha de CALENDARIO (sin hora).
        /// El dominio trata la membresía por días corridos, no por instante.
        /// Usar DateTime + DateTime.UtcNow contaminaba la columna con la hora
        /// UTC y corría los límites un día.
        /// </summary>
        public DateOnly FechaInicio { get; set; }

        /// <summary>
        /// Fecha de fin como fecha de CALENDARIO (sin hora). Ver FechaInicio.
        /// </summary>
        public DateOnly FechaFin { get; set; }

        public bool Activa { get; set; } = true;


        public Cliente Cliente { get; set; }
        public TipoMembresia TipoMembresia { get; set; }

        public List<Pago> Pagos { get; set; } = new();
    }
}
