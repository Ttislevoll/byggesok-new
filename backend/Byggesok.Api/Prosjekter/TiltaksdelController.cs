using System.ComponentModel.DataAnnotations;
using Byggesok.Api.Database;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Byggesok.Api.Prosjekter;

/// <param name="Geometri">Uten den står geometrien uendret.</param>
public record TiltaksdelSkjema(
    [Required, MaxLength(200)] string Navn,
    string? Beskrivelse,
    TiltaksdelGeometry? Geometri);

/// <param name="Id">Settes bare når en slettet tiltaksdel gjenopprettes, sammen med <paramref name="Opprettet"/>.</param>
/// <param name="Opprettet">Bestemmer plassen i listen.</param>
public record NyTiltaksdel(
    [Required, MaxLength(200)] string Navn,
    string? Beskrivelse,
    [Required, AllowedValues("mur")] string Tiltakstype,
    [Required] TiltaksdelGeometry Geometri,
    Guid? Id,
    DateTimeOffset? Opprettet);

public record TiltaksdelSvar(
    Guid Id, string Tiltakstype, string Navn, string? Beskrivelse, TiltaksdelGeometry Geometri, DateTimeOffset Opprettet)
{
    public static TiltaksdelSvar Fra(Tiltaksdel t) =>
        new(t.Id, t.Tiltakstype, t.Navn, t.Beskrivelse, TiltaksdelGeometry.Fra(t.Geometri), t.Opprettet);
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

        if (ny.Id is { } id && await db.Set<Tiltaksdel>().AnyAsync(t => t.Id == id, ct))
            return Problem(statusCode: StatusCodes.Status409Conflict, title: "Tiltaksdelen finnes allerede");

        var nå = DateTimeOffset.UtcNow;
        var del = new Tiltaksdel
        {
            Id = ny.Id ?? Guid.Empty,
            ProsjektId = prosjektId,
            Tiltakstype = ny.Tiltakstype,
            Navn = ny.Navn.Trim(),
            Beskrivelse = FreeText.Rens(ny.Beskrivelse),
            Geometri = geometri,
            Opprettet = ny.Opprettet?.ToUniversalTime() ?? nå,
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

        if (skjema.Geometri is not null)
        {
            var (geometri, feil) = skjema.Geometri.TilGeometri();
            if (geometri is null) return Problem(statusCode: StatusCodes.Status400BadRequest, title: feil);
            del.Geometri = geometri;
        }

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
