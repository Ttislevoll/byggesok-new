using System.ComponentModel.DataAnnotations;
using Byggesok.Api.Database;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Byggesok.Api.Prosjekter;

public record TiltaksdelSkjema([Required, MaxLength(200)] string Navn, string? Beskrivelse);

public record NyTiltaksdel(
    [Required, MaxLength(200)] string Navn,
    string? Beskrivelse,
    [Required, AllowedValues("mur")] string Tiltakstype,
    [Required] TiltaksdelGeometry Geometri);

public record TiltaksdelSvar(Guid Id, string Tiltakstype, string Navn, string? Beskrivelse, TiltaksdelGeometry Geometri)
{
    public static TiltaksdelSvar Fra(Tiltaksdel t) =>
        new(t.Id, t.Tiltakstype, t.Navn, t.Beskrivelse, TiltaksdelGeometry.Fra(t.Geometri));
}

[ApiController]
[Route("api/prosjekter/{prosjektId:guid}/tiltaksdeler")]
public class TiltaksdelController(ByggesokDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<List<TiltaksdelSvar>>> Liste(Guid prosjektId, CancellationToken ct)
    {
        if (!await db.Prosjekter.AnyAsync(p => p.Id == prosjektId, ct)) return NotFound();

        var deler = await db.Set<Tiltaksdel>()
            .AsNoTracking()
            .Where(t => t.ProsjektId == prosjektId)
            .OrderBy(t => t.Opprettet)
            .ToListAsync(ct);
        return deler.Select(TiltaksdelSvar.Fra).ToList();
    }

    [HttpPost]
    public async Task<ActionResult<TiltaksdelSvar>> Opprett(Guid prosjektId, NyTiltaksdel ny, CancellationToken ct)
    {
        if (await db.Prosjekter.FindAsync([prosjektId], ct) is not { } prosjekt) return NotFound();

        var (geometri, feil) = ny.Geometri.TilGeometri();
        if (geometri is null) return Problem(statusCode: StatusCodes.Status400BadRequest, title: feil);

        var nå = DateTimeOffset.UtcNow;
        var del = new Tiltaksdel
        {
            ProsjektId = prosjektId,
            Tiltakstype = ny.Tiltakstype,
            Navn = ny.Navn.Trim(),
            Beskrivelse = FreeText.Rens(ny.Beskrivelse),
            Geometri = geometri,
            Opprettet = nå,
            Endret = nå,
        };
        db.Add(del);
        prosjekt.Endret = nå;
        await db.SaveChangesAsync(ct);
        return StatusCode(StatusCodes.Status201Created, TiltaksdelSvar.Fra(del));
    }

    [HttpPut("{id:guid}")]
    public async Task<ActionResult<TiltaksdelSvar>> Endre(
        Guid prosjektId, Guid id, TiltaksdelSkjema skjema, CancellationToken ct)
    {
        if (await Finn(prosjektId, id, ct) is not var (prosjekt, del)) return NotFound();

        var nå = DateTimeOffset.UtcNow;
        del.Navn = skjema.Navn.Trim();
        del.Beskrivelse = FreeText.Rens(skjema.Beskrivelse);
        del.Endret = nå;
        prosjekt.Endret = nå;
        await db.SaveChangesAsync(ct);
        return TiltaksdelSvar.Fra(del);
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Slett(Guid prosjektId, Guid id, CancellationToken ct)
    {
        if (await Finn(prosjektId, id, ct) is not var (prosjekt, del)) return NotFound();

        db.Remove(del);
        prosjekt.Endret = DateTimeOffset.UtcNow;
        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    private async Task<(Prosjekt, Tiltaksdel)?> Finn(Guid prosjektId, Guid id, CancellationToken ct)
    {
        if (await db.Prosjekter.FindAsync([prosjektId], ct) is not { } prosjekt) return null;
        var del = await db.Set<Tiltaksdel>().SingleOrDefaultAsync(t => t.Id == id && t.ProsjektId == prosjektId, ct);
        return del is null ? null : (prosjekt, del);
    }
}
