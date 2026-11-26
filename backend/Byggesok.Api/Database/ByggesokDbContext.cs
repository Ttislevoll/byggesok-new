using Microsoft.EntityFrameworkCore;

namespace Byggesok.Api.Database;

public class ByggesokDbContext(DbContextOptions<ByggesokDbContext> options) : DbContext(options)
{
    protected override void OnModelCreating(ModelBuilder modelBuilder) =>
        modelBuilder.HasPostgresExtension("postgis");
}
