using System.ComponentModel.DataAnnotations;
using Byggesok.Api.Database;
using Byggesok.Api.Kommune;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Byggesok.Api.Prosjekter;

public record ProsjektSkjema([Required, MaxLength(200)] string Navn, string? Beskrivelse);

public record ProsjektSvar(
    Guid Id, string Navn, string? Beskrivelse, string Kommunenummer, DateTimeOffset Opprettet, DateTimeOffset Endret)
{
    public static ProsjektSvar Fra(Prosjekt p) =>
        new(p.Id, p.Navn, p.Beskrivelse, p.Kommunenummer, p.Opprettet, p.Endret);
}

[ApiController]
[Route("api/prosjekter")]
public class ProsjektController(ByggesokDbContext db, IOptions<KommuneSettings> kommune) : ControllerBase
{
    private static string? Rens(string? tekst) => string.IsNullOrWhiteSpace(tekst) ? null : tekst.Trim();

    [HttpGet]
    public async Task<IReadOnlyList<ProsjektSvar>> Liste(CancellationToken ct)
    {
        var prosjekter = await db.Prosjekter.AsNoTracking().OrderByDescending(p => p.Endret).ToListAsync(ct);
        return prosjekter.Select(ProsjektSvar.Fra).ToList();
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ProsjektSvar>> Hent(Guid id, CancellationToken ct) =>
        await db.Prosjekter.FindAsync([id], ct) is { } prosjekt ? ProsjektSvar.Fra(prosjekt) : NotFound();

    [HttpPost]
    public async Task<ActionResult<ProsjektSvar>> Opprett(ProsjektSkjema skjema, CancellationToken ct)
    {
        var nå = DateTimeOffset.UtcNow;
        var prosjekt = new Prosjekt
        {
            Navn = skjema.Navn.Trim(),
            Beskrivelse = Rens(skjema.Beskrivelse),
            Kommunenummer = kommune.Value.Nummer,
            Eier = "lokal",
            Opprettet = nå,
            Endret = nå,
        };
        db.Prosjekter.Add(prosjekt);
        await db.SaveChangesAsync(ct);
        return CreatedAtAction(nameof(Hent), new { id = prosjekt.Id }, ProsjektSvar.Fra(prosjekt));
    }

    [HttpPut("{id:guid}")]
    public async Task<ActionResult<ProsjektSvar>> Endre(Guid id, ProsjektSkjema skjema, CancellationToken ct)
    {
        if (await db.Prosjekter.FindAsync([id], ct) is not { } prosjekt) return NotFound();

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
}
