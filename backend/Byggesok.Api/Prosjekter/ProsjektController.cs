using System.ComponentModel.DataAnnotations;
using Byggesok.Api.Database;
using Byggesok.Api.Eiendom;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Byggesok.Api.Prosjekter;

public record ProsjektSkjema([Required, MaxLength(200)] string Navn, string? Beskrivelse);

public record NyttProsjekt(
    [Required, MaxLength(200)] string Navn, string? Beskrivelse, IReadOnlyList<NyEiendom>? Eiendommer);

[ApiController]
[Route("api/prosjekter")]
public class ProsjektController(ByggesokDbContext db, ProsjektEiendomService eiendommer) : ControllerBase
{
    private static string? Rens(string? tekst) => string.IsNullOrWhiteSpace(tekst) ? null : tekst.Trim();

    [HttpGet]
    public async Task<IReadOnlyList<ProsjektSvar>> Liste(CancellationToken ct)
    {
        var prosjekter = await db.Prosjekter.AsNoTracking().Include(p => p.Eiendommer).OrderByDescending(p => p.Endret).ToListAsync(ct);
        return prosjekter.Select(ProsjektSvar.Fra).ToList();
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ProsjektSvar>> Hent(Guid id, CancellationToken ct) =>
        await Finn(id, ct) is { } prosjekt ? ProsjektSvar.Fra(prosjekt) : NotFound();

    [HttpPost]
    public async Task<ActionResult<ProsjektSvar>> Opprett(NyttProsjekt skjema, CancellationToken ct)
    {
        var nå = DateTimeOffset.UtcNow;
        var prosjekt = new Prosjekt
        {
            Navn = skjema.Navn.Trim(),
            Beskrivelse = Rens(skjema.Beskrivelse),
            Eier = "lokal",
            Opprettet = nå,
            Endret = nå,
        };
        foreach (var ny in skjema.Eiendommer ?? [])
        {
            // Svikter én, opprettes heller ikke prosjektet
            var (_, avslag) = await eiendommer.LeggTil(prosjekt, ny, ct);
            if (avslag is not null) return Problem(statusCode: avslag.Status, title: avslag.Melding);
        }
        db.Prosjekter.Add(prosjekt);
        await db.SaveChangesAsync(ct);
        return CreatedAtAction(nameof(Hent), new { id = prosjekt.Id }, ProsjektSvar.Fra(prosjekt));
    }

    [HttpPut("{id:guid}")]
    public async Task<ActionResult<ProsjektSvar>> Endre(Guid id, ProsjektSkjema skjema, CancellationToken ct)
    {
        if (await Finn(id, ct) is not { } prosjekt) return NotFound();

        prosjekt.Navn = skjema.Navn.Trim();
        prosjekt.Beskrivelse = Rens(skjema.Beskrivelse);
        prosjekt.Endret = DateTimeOffset.UtcNow;
        await db.SaveChangesAsync(ct);
        return ProsjektSvar.Fra(prosjekt);
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Slett(Guid id, CancellationToken ct)
    {
        var slettet = await db.Prosjekter.Where(p => p.Id == id).ExecuteDeleteAsync(ct);
        return slettet == 0 ? NotFound() : NoContent();
    }

    private Task<Prosjekt?> Finn(Guid id, CancellationToken ct) =>
        db.Prosjekter.Include(p => p.Eiendommer).SingleOrDefaultAsync(p => p.Id == id, ct);
}
