using Byggesok.Api.Analysis;
using Byggesok.Api.Eiendom;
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
        modelBuilder.Entity<Prosjekt>().HasMany(p => p.Eiendommer).WithOne().HasForeignKey(e => e.ProsjektId);

        var eiendom = modelBuilder.Entity<ProsjektEiendom>();
        eiendom.ToTable("ProsjektEiendommer");
        // Samme eiendom kan bare ligge i et prosjekt én gang
        eiendom.HasIndex(e => new { e.ProsjektId, e.Kommunenummer, e.Gnr, e.Bnr, e.Festenr }).IsUnique();
        eiendom.HasMany(e => e.Teiger).WithOne().HasForeignKey(t => t.ProsjektEiendomId);

        var teig = modelBuilder.Entity<Teigkopi>();
        teig.ToTable("Teigkopier");
        teig.Property(t => t.Geometri).HasColumnType("geometry(Polygon, 25832)");

        var analyse = modelBuilder.Entity<SisteAnalyse>();
        analyse.ToTable("SisteAnalyser");
        analyse.HasKey(a => a.ProsjektId);
        analyse.HasOne<Prosjekt>().WithOne().HasForeignKey<SisteAnalyse>(a => a.ProsjektId).OnDelete(DeleteBehavior.Cascade);
        analyse.HasMany(a => a.Sjekker).WithOne().HasForeignKey(s => s.ProsjektId).OnDelete(DeleteBehavior.Cascade);
        analyse.HasMany(a => a.Funn).WithOne().HasForeignKey(f => f.ProsjektId).OnDelete(DeleteBehavior.Cascade);
        var lagretSjekk = modelBuilder.Entity<LagretSjekk>();
        lagretSjekk.ToTable("AnalyseSjekker").HasKey(s => new { s.ProsjektId, s.Rekkefølge });
        lagretSjekk.Property(s => s.Status).HasConversion<string>();
        var lagretFunn = modelBuilder.Entity<LagretFunn>();
        lagretFunn.ToTable("AnalyseFunn").HasKey(f => new { f.ProsjektId, f.Rekkefølge });
        lagretFunn.Property(f => f.Merkelapp).HasConversion<string>();

        var tiltaksdel = modelBuilder.Entity<Tiltaksdel>();
        tiltaksdel.ToTable("Tiltaksdeler");
        tiltaksdel.Property(t => t.Navn).HasMaxLength(200);
        tiltaksdel.Property(t => t.Geometri).HasColumnType("geometry(Geometry, 25832)");
        tiltaksdel.Property(t => t.OppgittLengde).HasPrecision(11, 2);
        tiltaksdel.Property(t => t.OppgittHøyde).HasPrecision(11, 2);
        tiltaksdel.Property(t => t.OppgittGrunnflate).HasPrecision(11, 2);
        tiltaksdel.Property(t => t.Materiale).HasMaxLength(200);
        tiltaksdel.HasOne<Prosjekt>().WithMany().HasForeignKey(t => t.ProsjektId);
    }
}
