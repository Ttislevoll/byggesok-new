using Byggesok.Api.Database;
using Byggesok.Api.Eiendom;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Byggesok.Api.Prosjekter;

[ApiController]
[Route("api/prosjekter/{prosjektId:guid}/forslag")]
public class SuggestionController(ByggesokDbContext db, SuggestionService tjeneste) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<Forslagsliste>> Hent(Guid prosjektId, CancellationToken ct)
    {
        var prosjekt = await db.Prosjekter
            .AsNoTracking()
            .Include(p => p.Eiendommer)
            .SingleOrDefaultAsync(p => p.Id == prosjektId, ct);
        if (prosjekt is null) return NotFound();

        var deler = await db.Set<Tiltaksdel>()
            .AsNoTracking()
            .Where(t => t.ProsjektId == prosjektId)
            .OrderBy(t => t.Opprettet)
            .ToListAsync(ct);
        var iProsjektet = prosjekt.Eiendommer
            .Select(e => new Matrikkel(e.Kommunenummer, e.Gnr, e.Bnr, e.Festenr))
            .ToHashSet();
        return await tjeneste.Finn(deler, iProsjektet, ct);
    }
}
