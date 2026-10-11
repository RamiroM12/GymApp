using System.ComponentModel.DataAnnotations;

namespace GymApp.Models
{
    public enum EstadosMembresia
    {
        [Display(Name = "Activo")]
        Activo = 1,

        [Display(Name = "Vencido")]
        Vencido = 2,

        [Display(Name = "Sin membresía")]
        SinMembresia = 3,

        [Display(Name = "Pausado")]
        Pausado = 4
    }
}