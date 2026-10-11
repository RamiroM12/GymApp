using GymApp.Helpers;
using GymApp.Services;
using Microsoft.AspNetCore.Mvc;

namespace GymApp.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class ExcelExportController : ControllerBase
    {
        private const string XlsxContentType =
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

        private readonly IExcelExportService _excelExportService;

        public ExcelExportController(IExcelExportService excelExportService)
        {
            _excelExportService = excelExportService;
        }

        [HttpGet("ExportPayments")]
        public async Task<IActionResult> ExportPayments()
        {
            try
            {
                var fileContent = await _excelExportService.ExportPaymentsAsync();

                return File(fileContent, XlsxContentType, "Pagos.xlsx");
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "Error al exportar pagos", error = ex.Message });
            }
        }

        [HttpGet("ExportPaymentsByDate")]
        public async Task<IActionResult> ExportPaymentsByDate([FromQuery] DateTime startDate, [FromQuery] DateTime endDate)
        {
            try
            {
                if (startDate > endDate)
                {
                    return BadRequest(new { message = "La fecha inicial no puede ser mayor a la fecha final" });
                }

                // startDate/endDate son días elegidos por el usuario en hora
                // ARGENTINA. Se traducen a las fronteras UTC del rango:
                // [medianoche ART del primer día, medianoche ART del día siguiente
                // al último). Convertir esto evita el off-by-one que metía al pago
                // de las 21:00 ART del último día en el día siguiente UTC.
                var startUtc = TimeZoneHelper.ArgentinaMidnightToUtc(startDate);
                var endUtc = TimeZoneHelper.ArgentinaMidnightToUtc(endDate.Date.AddDays(1));

                var fileContent = await _excelExportService.ExportPaymentsAsync(startUtc, endUtc);

                return File(
                    fileContent,
                    XlsxContentType,
                    $"Pagos_{startDate:yyyyMMdd}_{endDate:yyyyMMdd}.xlsx"
                );
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "Error al exportar pagos por fecha", error = ex.Message });
            }
        }
    }
}
