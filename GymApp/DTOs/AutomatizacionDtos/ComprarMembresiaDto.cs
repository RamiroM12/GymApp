using System.ComponentModel.DataAnnotations;

namespace GymApp.DTOs.AutomatizacionDtos
{
public class ComprarMembresiaDto
        {
            [Required(ErrorMessage = "El ID del cliente es requerido")]
            public int ClienteId { get; set; }

            [Required(ErrorMessage = "El ID del tipo de membresía es requerido")]
            public int TipoMembresiaId { get; set; }

            [Required(ErrorMessage = "El ID del método de pago es requerido")]
            public int MetodoPagoId { get; set; }

            /// <summary>
            /// Clave de idempotencia que genera el frontend. Opcional: si no viene,
            /// la compra se procesa normal (comportamiento legacy). Si viene y ya
            /// existe un pago con esa clave, se devuelve ese pago sin cobrar de nuevo.
            /// </summary>
            [MaxLength(64)]
            public string? RequestId { get; set; }
        }
}