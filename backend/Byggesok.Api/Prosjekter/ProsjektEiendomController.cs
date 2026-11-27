using Byggesok.Api.Database;
using Byggesok.Api.Eiendom;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Byggesok.Api.Prosjekter;

[ApiController]
[Route("api/prosjekter/{prosjektId:guid}/eiendommer")]
public class ProsjektEiendomController(ByggesokDbContext db, ProsjektEiendomService tjeneste) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<List<LagretEiendomSvar>>> Liste(Guid prosjektId, CancellationToken ct)
    {
        if (!await db.Prosjekter.AnyAsync(p => p.Id == prosjektId, ct)) return NotFound();

        var eiendommer = await db.Set<ProsjektEiendom>()
            .AsNoTracking()
            .Include(e => e.Teiger)
            .Where(e => e.ProsjektId == prosjektId)
            .OrderBy(e => e.LagtTil)
            .ToListAsync(ct);
        return eiendommer.Select(LagretEiendomSvar.Fra).ToList();
    }

    [HttpPost]
    public async Task<ActionResult<LagretEiendomSvar>> LeggTil(Guid prosjektId, Matrikkel matrikkel, CancellationToken ct)
    {
        if (await Hent(prosjektId, ct) is not { } prosjekt) return NotFound();

        var (eiendom, avslag) = await tjeneste.LeggTil(prosjekt, matrikkel, ct);
        if (avslag is not null) return Problem(statusCode: avslag.Status, title: avslag.Melding);

        await db.SaveChangesAsync(ct);
        return StatusCode(StatusCodes.Status201Created, LagretEiendomSvar.Fra(eiendom!));
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Fjern(Guid prosjektId, Guid id, CancellationToken ct)
    {
        if (await Hent(prosjektId, ct) is not { } prosjekt) return NotFound();
        if (prosjekt.Eiendommer.SingleOrDefault(e => e.Id == id) is not { } eiendom) return NotFound();

        prosjekt.Eiendommer.Remove(eiendom);
        db.Remove(eiendom);
        if (prosjekt.Eiendommer.Count == 0)
        {
            prosjekt.Kommunenummer = null;
            prosjekt.Kommunenavn = null;
        }
        prosjekt.Endret = DateTimeOffset.UtcNow;
        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    private Task<Prosjekt?> Hent(Guid id, CancellationToken ct) =>
        db.Prosjekter.Include(p => p.Eiendommer).SingleOrDefaultAsync(p => p.Id == id, ct);
}
