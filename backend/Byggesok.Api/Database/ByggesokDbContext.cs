using Byggesok.Api.Prosjekter;
using Microsoft.EntityFrameworkCore;

namespace Byggesok.Api.Database;

public class ByggesokDbContext(DbContextOptions<ByggesokDbContext> options) : DbContext(options)
{
    public DbSet<Prosjekt> Prosjekter => Set<Prosjekt>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.HasPostgresExtension("postgis");
        modelBuilder.Entity<Prosjekt>().Property(p => p.Navn).HasMaxLength(200);
    }
}
