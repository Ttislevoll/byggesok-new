using Byggesok.Api.Database;
using Byggesok.Api.Prosjekter;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Byggesok.Api.Analysis;

[ApiController]
[Route("api/prosjekter/{prosjektId:guid}/analyse")]
public class AnalysisController(ByggesokDbContext db, AnalysisService analyse) : ControllerBase
{
    /// <summary>Kjører analysen på nytt og lagrer den som prosjektets siste.</summary>
    [HttpPost]
    public async Task<ActionResult<Analyse>> Kjør(Guid prosjektId, CancellationToken ct)
    {
        if (!await db.Prosjekter.AnyAsync(p => p.Id == prosjektId, ct)) return NotFound();

        var deler = await db.Set<Tiltaksdel>()
            .AsNoTracking()
            .Where(t => t.ProsjektId == prosjektId)
            .OrderBy(t => t.Opprettet)
            .ToListAsync(ct);
        var teiger = await db.Set<ProsjektEiendom>()
            .AsNoTracking()
            .Where(e => e.ProsjektId == prosjektId)
            .SelectMany(e => e.Teiger)
            .ToListAsync(ct);
        var resultat = await analyse.Kjør(new AnalyseGrunnlag(deler, teiger), ct);

        // Eldre analyser lagres ikke: den forrige byttes ut i samme transaksjon
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        await db.Set<SisteAnalyse>().Where(a => a.ProsjektId == prosjektId).ExecuteDeleteAsync(ct);
        var lagret = SisteAnalyse.Fra(prosjektId, resultat);
        db.Add(lagret);
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return lagret.TilAnalyse();
    }

    /// <summary>Den lagrede analysen, eller 204 når prosjektet ikke er analysert ennå.</summary>
    [HttpGet]
    public async Task<ActionResult<Analyse>> Hent(Guid prosjektId, CancellationToken ct)
    {
        if (!await db.Prosjekter.AnyAsync(p => p.Id == prosjektId, ct)) return NotFound();
        var lagret = await db.Set<SisteAnalyse>()
            .AsNoTracking().AsSplitQuery()
            .Include(a => a.Sjekker).Include(a => a.Funn)
            .SingleOrDefaultAsync(a => a.ProsjektId == prosjektId, ct);
        return lagret is null ? NoContent() : lagret.TilAnalyse();
    }
}
