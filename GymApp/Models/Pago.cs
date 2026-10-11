using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace GymApp.Models
{
    public class Pago
    {
        public int Id { get; set; }

        [Required]
        public int ClienteId { get; set; }

        [Required]
        public int MembresiaId { get; set; }

        [Required]
        public int MetodoPagoId { get; set; }

        [Required]
        public DateTime FechaPago { get; set; } = DateTime.UtcNow;

        [Required]
        [Column(TypeName = "decimal(10,2)")]
        public decimal Monto { get; set; }

        [MaxLength(200)]
        public string Descripcion { get; set; }

        [MaxLength(50)]
        public string Estado { get; set; } = "Completado";

        /// <summary>
        /// Clave de idempotencia enviada por el frontend al comprar una membresía.
        ///
        /// Si el mismo RequestId llega dos veces, la segunda NO vuelve a cobrar:
        /// devuelve el resultado de la primera. Existe por el caso del doble click
        /// o el reintento por red caída, que antes generaba dos pagos por la misma
        /// compra.
        ///
        /// Nullable a propósito: los pagos cargados por otros caminos (importaciones,
        /// cargas manuales, el seed) no pasan por el flujo de compra y no deben
        /// competir por el índice único.
        /// </summary>
        [MaxLength(64)]
        public string? RequestId { get; set; }


        public Cliente Cliente { get; set; }
        public Membresia Membresia { get; set; }
        public MetodoPago MetodoPago { get; set; }
    }
}
