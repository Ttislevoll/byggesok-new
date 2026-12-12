using Byggesok.Api.Database;
using Byggesok.Api.Prosjekter;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Byggesok.Api.Analysis;

[ApiController]
[Route("api/prosjekter/{prosjektId:guid}/analyse")]
public class AnalysisController(ByggesokDbContext db, AnalysisService analyse) : ControllerBase
{
    /// <summary>Kjører analysen på nytt. Resultatet lagres ikke.</summary>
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
        return await analyse.Kjør(new AnalyseGrunnlag(deler, teiger), ct);
    }
}
