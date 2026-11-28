using Byggesok.Api.Database;
using Byggesok.Api.Prosjekter;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Byggesok.Api.Plans;

[ApiController]
[Route("api/prosjekter/{prosjektId:guid}/planforslag")]
public class PlanProposalController(ByggesokDbContext db, PlanProposalService tjeneste) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<Planforslagsliste>> Hent(Guid prosjektId, CancellationToken ct)
    {
        if (!await db.Prosjekter.AnyAsync(p => p.Id == prosjektId, ct)) return NotFound();

        var geometrier = await db.Set<Tiltaksdel>()
            .AsNoTracking()
            .Where(t => t.ProsjektId == prosjektId)
            .OrderBy(t => t.Opprettet)
            .Select(t => t.Geometri)
            .ToListAsync(ct);
        var teiger = await db.Set<ProsjektEiendom>()
            .AsNoTracking()
            .Where(e => e.ProsjektId == prosjektId)
            .SelectMany(e => e.Teiger)
            .Select(t => t.Geometri)
            .ToListAsync(ct);
        return await tjeneste.Finn([.. geometrier, .. teiger], ct);
    }
}
