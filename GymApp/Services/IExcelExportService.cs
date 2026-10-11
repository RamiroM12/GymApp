namespace GymApp.Services
{
    public interface IExcelExportService
    {
        Task<byte[]> ExportPaymentsAsync();

        /// <summary>
        /// Exporta los pagos cuyo FechaPago cae en el rango.
        /// </summary>
        /// <param name="startUtc">Instante UTC de inicio (inclusive).</param>
        /// <param name="endUtc">Instante UTC de fin (exclusivo).</param>
        Task<byte[]> ExportPaymentsAsync(DateTime startUtc, DateTime endUtc);
    }
}
