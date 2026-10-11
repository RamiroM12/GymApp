namespace GymApp.DTOs.AutomatizacionDtos
{
    public class ResultadoCompraMembresiaDto
    {
        public int MembresiaId { get; set; }
        public int ClienteId { get; set; }
        public string ClienteNombre { get; set; } = null!;
        public string TipoMembresia { get; set; } = null!;
        public DateOnly FechaInicio { get; set; }
        public DateOnly FechaFin { get; set; }
        
        public int PagoId { get; set; }
        public decimal Monto { get; set; }
        public string MetodoPago { get; set; } = null!;
        public string Descripcion { get; set; } = null!;

        /// <summary>
        /// True cuando esta respuesta es la de una compra que YA estaba registrada y
        /// se esta devolviendo por idempotencia (reintento o doble click). El
        /// frontend lo usa para no confirmar dos veces ante el mismo pago.
        /// </summary>
        public bool YaRegistrada { get; set; }
    }
}