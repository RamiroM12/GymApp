using GymApp.Data;
using GymApp.Helpers;
using GymApp.Models;
using Microsoft.EntityFrameworkCore;
using OfficeOpenXml;

namespace GymApp.Services
{
    public class ExcelExportService : IExcelExportService
    {
        private const int HeaderRow = 1;
        private const int FirstDataRow = 2;
        private const string SheetName = "Pagos";

        private static readonly string[] Headers =
        {
            "Cliente", "Email", "Tipo Membresía", "Monto", "Fecha Pago", "Método Pago", "Descripción"
        };

        private readonly GymAppDbContext _context;

        public ExcelExportService(GymAppDbContext context)
        {
            _context = context;
            // EPPlus 7.x: licencia no comercial.
            ExcelPackage.LicenseContext = LicenseContext.NonCommercial;
        }

        public async Task<byte[]> ExportPaymentsAsync()
        {
            var pagos = await QueryPagos().ToListAsync();
            return BuildWorkbook(pagos);
        }

        public async Task<byte[]> ExportPaymentsAsync(DateTime startUtc, DateTime endUtc)
        {
            // startUtc/endUtc ya vienen convertidos desde hora argentina por el
            // controller (frontera exclusiva al final).
            var pagos = await QueryPagos()
                .Where(p => p.FechaPago >= startUtc && p.FechaPago < endUtc)
                .ToListAsync();

            return BuildWorkbook(pagos);
        }

        /// <summary>
        /// Query base para los exports. Incluye TODO lo que la planilla muestra
        /// (incluido MetodoPago, que antes faltaba y hacía que la columna
        /// "Método Pago" terminara repitiendo el tipo de membresía), va
        /// AsNoTracking (lectura) y ordena por fecha descendente.
        /// </summary>
        private IQueryable<Pago> QueryPagos() =>
            _context.Pagos
                .AsNoTracking()
                .Include(p => p.Cliente)
                .Include(p => p.MetodoPago)
                .Include(p => p.Membresia)
                .ThenInclude(m => m.TipoMembresia)
                .OrderByDescending(p => p.FechaPago);

        private static byte[] BuildWorkbook(IReadOnlyList<Pago> pagos)
        {
            using var package = new ExcelPackage();
            var sheet = package.Workbook.Worksheets.Add(SheetName);

            for (var col = 0; col < Headers.Length; col++)
            {
                sheet.Cells[HeaderRow, col + 1].Value = Headers[col];
            }

            using (var headerRange = sheet.Cells[HeaderRow, 1, HeaderRow, Headers.Length])
            {
                headerRange.Style.Font.Bold = true;
                headerRange.Style.Font.Color.SetColor(System.Drawing.Color.White);
                headerRange.Style.Fill.PatternType = OfficeOpenXml.Style.ExcelFillStyle.Solid;
                headerRange.Style.Fill.BackgroundColor.SetColor(System.Drawing.Color.FromArgb(59, 130, 246));
            }

            var row = FirstDataRow;

            foreach (var pago in pagos)
            {
                var nombre = $"{pago.Cliente?.Nombre} {pago.Cliente?.Apellido}".Trim();

                sheet.Cells[row, 1].Value = string.IsNullOrWhiteSpace(nombre) ? "N/A" : nombre;
                sheet.Cells[row, 2].Value = pago.Cliente?.Email ?? "N/A";
                sheet.Cells[row, 3].Value = pago.Membresia?.TipoMembresia?.Nombre ?? "N/A";
                sheet.Cells[row, 4].Value = pago.Monto;
                // DateTime real (no string) convertido a ART: queda ordenable y
                // filtrable en Excel y no arrastra el off-by-one del UTC crudo.
                sheet.Cells[row, 5].Value = TimeZoneHelper.ToArgentina(pago.FechaPago);
                sheet.Cells[row, 6].Value = pago.MetodoPago?.Nombre ?? "N/A";
                sheet.Cells[row, 7].Value = pago.Descripcion ?? "";

                row++;
            }

            if (row > FirstDataRow)
            {
                using var fechaRange = sheet.Cells[FirstDataRow, 5, row - 1, 5];
                fechaRange.Style.Numberformat.Format = "dd/mm/yyyy";

                using var montoRange = sheet.Cells[FirstDataRow, 4, row - 1, 4];
                montoRange.Style.Numberformat.Format = "#,##0.00";
            }

            if (sheet.Dimension is not null)
            {
                sheet.Cells[sheet.Dimension.Address].AutoFitColumns();
            }

            return package.GetAsByteArray();
        }
    }
}
