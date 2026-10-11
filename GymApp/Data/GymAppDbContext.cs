using GymApp.Models;
using Microsoft.EntityFrameworkCore;

namespace GymApp.Data
{
    public class GymAppDbContext : DbContext
    {
        public GymAppDbContext(DbContextOptions<GymAppDbContext> options) : base(options)
        {
        }

        public DbSet<Cliente> Clientes { get; set; }
        public DbSet<TipoMembresia> TiposMembresia { get; set; }
        public DbSet<Membresia> Membresias { get; set; }
        public DbSet<Pago> Pagos { get; set; }
        public DbSet<MetodoPago> MetodosPago { get; set; }

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            base.OnModelCreating(modelBuilder);

            // Cliente -> Membresias
            modelBuilder.Entity<Membresia>()
                .HasOne(m => m.Cliente)
                .WithMany(c => c.Membresias)
                .HasForeignKey(m => m.ClienteId)
                .OnDelete(DeleteBehavior.Restrict);

            // Membresia -> TipoMembresia
            modelBuilder.Entity<Membresia>()
                .HasOne(m => m.TipoMembresia)
                .WithMany(t => t.Membresias)
                .HasForeignKey(m => m.TipoMembresiaId)
                .OnDelete(DeleteBehavior.Restrict);

            // REGLA DE NEGOCIO: un cliente no puede tener dos membresias activas a la vez.
            //
            // Este indice unico PARCIAL es la garantia real de la regla. Un "if" en
            // el servicio NO alcanza: si dos personas compran membresia para el mismo
            // cliente al mismo tiempo (doble click, dos terminales), ambos pasan el
            // chequeo y los dos insertan. Solo la base puede serializar eso.
            //
            // El filtro "WHERE Activa = true" es lo que hace que sea PARCIAL: permite
            // cuantas membresias inactivas haga falta (el historial del cliente),
            // pero como maximo una activa.
            modelBuilder.Entity<Membresia>()
                .HasIndex(m => m.ClienteId)
                .HasFilter("\"Activa\" = true")
                .IsUnique()
                .HasDatabaseName("UX_Membresias_UnaActivaPorCliente");

            // Pago -> Cliente
            modelBuilder.Entity<Pago>()
                .HasOne(p => p.Cliente)
                .WithMany(c => c.Pagos)
                .HasForeignKey(p => p.ClienteId)
                .OnDelete(DeleteBehavior.Restrict);

            // Pago -> Membresia
            modelBuilder.Entity<Pago>()
                .HasOne(p => p.Membresia)
                .WithMany(m => m.Pagos)
                .HasForeignKey(p => p.MembresiaId)
                .OnDelete(DeleteBehavior.Restrict);

            // Pago -> MetodoPago
            modelBuilder.Entity<Pago>()
                .HasOne(p => p.MetodoPago)
                .WithMany(mp => mp.Pagos)
                .HasForeignKey(p => p.MetodoPagoId)
                .OnDelete(DeleteBehavior.Restrict);

            // IDEMPOTENCIA: una compra con el mismo RequestId no puede cobrarse dos
            // veces. Este indice unico es la garantia real, por el mismo motivo que
            // el de membresias: dos requests identicos pueden pasar a la vez el
            // chequeo "SELECT" del servicio y ambos insertar.
            //
            // El filtro "IS NOT NULL" lo hace parcial: los pagos que no vienen del
            // flujo de compra (seed, cargas manuales) quedan con RequestId null y se
            // ignoran. En Postgres los null no colisionan en un indice unico, asi
            // que el filtro ademas los saca del indice.
            modelBuilder.Entity<Pago>()
                .HasIndex(p => p.RequestId)
                .IsUnique()
                .HasFilter("\"RequestId\" IS NOT NULL")
                .HasDatabaseName("UX_Pagos_RequestId_Idempotencia");

            modelBuilder.Entity<MetodoPago>().HasData(
                new MetodoPago { Id = 1, Nombre = "Efectivo" },
                new MetodoPago { Id = 2, Nombre = "Transferencia" },
                new MetodoPago { Id = 3, Nombre = "Tarjeta" },
                new MetodoPago { Id = 4, Nombre = "MercadoPago" });
        }
    }
}
