namespace GymApp.DTOs.ClientesDtos
{
    public class ClienteDto
    {
        public int Id { get; set; }

        public string Nombre { get; set; } = null!;

        public string Apellido { get; set; } = null!; 

        public string Email { get; set; } = null!;

        public string Telefono { get; set; } = null!;

        public string Dni { get; set; } = string.Empty;

        public DateTime FechaRegistro { get; set; }

        public bool Activo { get; set; }
    }
}
