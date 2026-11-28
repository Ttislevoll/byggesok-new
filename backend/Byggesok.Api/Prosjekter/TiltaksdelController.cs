using System.ComponentModel.DataAnnotations;
using Byggesok.Api.Database;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using NetTopologySuite.Geometries;

namespace Byggesok.Api.Prosjekter;

/// <summary>Feltene brukeren fyller ut. Et felt som utelates, tømmes.</summary>
public record TiltaksdelFelter
{
    [Required, MaxLength(200)] public string Navn { get; init; } = "";
    public string? Beskrivelse { get; init; }
    [PositiveMeasure] public decimal? OppgittLengde { get; init; }
    [PositiveMeasure] public decimal? OppgittHøyde { get; init; }
    [PositiveMeasure] public decimal? OppgittGrunnflate { get; init; }
    [MaxLength(200)] public string? Materiale { get; init; }
    public string? Merknad { get; init; }

    public void SettPå(Tiltaksdel del)
    {
        del.Navn = Navn.Trim();
        del.Beskrivelse = FreeText.Rens(Beskrivelse);
        // Et mål som ikke gjelder geometritypen, lagres ikke
        del.OppgittLengde = del.Geometri is LineString ? OppgittLengde : null;
        del.OppgittHøyde = OppgittHøyde;
        del.OppgittGrunnflate = del.Geometri is Polygon ? OppgittGrunnflate : null;
        del.Materiale = FreeText.Rens(Materiale);
        del.Merknad = FreeText.Rens(Merknad);
    }
}

public record TiltaksdelSkjema : TiltaksdelFelter
{
    /// <summary>Uten den står tiltakstypen uendret.</summary>
    [Tiltakstype] public string? Tiltakstype { get; init; }

    /// <summary>Uten den står geometrien uendret.</summary>
    public TiltaksdelGeometry? Geometri { get; init; }
}

public record NyTiltaksdel : TiltaksdelFelter
{
    [Required, Tiltakstype] public string Tiltakstype { get; init; } = "";
    [Required] public TiltaksdelGeometry? Geometri { get; init; }

    /// <summary>Settes bare når en slettet tiltaksdel gjenopprettes, sammen med <see cref="Opprettet"/>.</summary>
    public Guid? Id { get; init; }

    /// <summary>Bestemmer plassen i listen.</summary>
    public DateTimeOffset? Opprettet { get; init; }
}

public record TiltaksdelSvar(
    Guid Id, string Tiltakstype, string Navn, string? Beskrivelse,
    decimal? OppgittLengde, decimal? OppgittHøyde, decimal? OppgittGrunnflate,
    string? Materiale, string? Merknad,
    TiltaksdelGeometry Geometri, DateTimeOffset Opprettet,
    bool UtenforEiendommene)
{
    public static TiltaksdelSvar Fra(Tiltaksdel t, TeigkopiCoverage dekning) =>
        new(t.Id, t.Tiltakstype, t.Navn, t.Beskrivelse, t.OppgittLengde, t.OppgittHøyde, t.OppgittGrunnflate,
            t.Materiale, t.Merknad, TiltaksdelGeometry.Fra(t.Geometri), t.Opprettet,
            dekning.Utenfor(t.Geometri));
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
        var dekning = await TeigkopiCoverage.ForProsjekt(db, prosjektId, ct);
        return deler.Select(d => TiltaksdelSvar.Fra(d, dekning)).ToList();
    }

    [HttpPost]
    public async Task<ActionResult<TiltaksdelSvar>> Opprett(Guid prosjektId, NyTiltaksdel ny, CancellationToken ct)
    {
        if (await db.Prosjekter.FindAsync([prosjektId], ct) is not { } prosjekt) return NotFound();

        var (geometri, feil) = ny.Geometri!.TilGeometri();
        if (geometri is null) return Problem(statusCode: StatusCodes.Status400BadRequest, title: feil);

        if (ny.Id is { } id && await db.Set<Tiltaksdel>().AnyAsync(t => t.Id == id, ct))
            return Problem(statusCode: StatusCodes.Status409Conflict, title: "Tiltaksdelen finnes allerede");

        var nå = DateTimeOffset.UtcNow;
        var del = new Tiltaksdel
        {
            Id = ny.Id ?? Guid.Empty,
            ProsjektId = prosjektId,
            Tiltakstype = ny.Tiltakstype,
            Navn = ny.Navn,
            Geometri = geometri,
            Opprettet = ny.Opprettet?.ToUniversalTime() ?? nå,
            Endret = nå,
        };
        ny.SettPå(del);
        db.Add(del);
        prosjekt.Endret = nå;
        await db.SaveChangesAsync(ct);
        return StatusCode(StatusCodes.Status201Created, await Svar(del, ct));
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
        del.Tiltakstype = skjema.Tiltakstype ?? del.Tiltakstype;
        skjema.SettPå(del);
        del.Endret = nå;
        prosjekt.Endret = nå;
        await db.SaveChangesAsync(ct);
        return await Svar(del, ct);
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

    private async Task<TiltaksdelSvar> Svar(Tiltaksdel del, CancellationToken ct) =>
        TiltaksdelSvar.Fra(del, await TeigkopiCoverage.ForProsjekt(db, del.ProsjektId, ct));

    private async Task<(Prosjekt, Tiltaksdel)?> Finn(Guid prosjektId, Guid id, CancellationToken ct)
    {
        if (await db.Prosjekter.FindAsync([prosjektId], ct) is not { } prosjekt) return null;
        var del = await db.Set<Tiltaksdel>().SingleOrDefaultAsync(t => t.Id == id && t.ProsjektId == prosjektId, ct);
        return del is null ? null : (prosjekt, del);
    }
}
