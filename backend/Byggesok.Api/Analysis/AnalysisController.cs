using System.Security.Cryptography;
using System.Text;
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

        // Før sjekkene kjører, så en endring underveis gir utdatert i stedet for å gå upåaktet hen
        var avtrykk = await Avtrykk(prosjektId, ct);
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
        var lagret = SisteAnalyse.Fra(prosjektId, resultat, avtrykk);
        db.Add(lagret);
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return lagret.TilAnalyse(lagret.Grunnlagsavtrykk);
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
        return lagret is null ? NoContent() : lagret.TilAnalyse(await Avtrykk(prosjektId, ct));
    }

    /// <summary>
    /// Avtrykk av det en analyse bygger på: tiltaksdelene (id og endringstidspunkt, så nye, endrede og slettede
    /// gir et annet avtrykk) og prosjektets eiendommer med teigkopier. Prosjektets navn og beskrivelse teller ikke med.
    /// </summary>
    private async Task<string> Avtrykk(Guid prosjektId, CancellationToken ct)
    {
        var deler = await db.Set<Tiltaksdel>().AsNoTracking().Where(t => t.ProsjektId == prosjektId)
            .Select(t => new { t.Id, t.Endret }).ToListAsync(ct);
        var eiendommer = await db.Set<ProsjektEiendom>().AsNoTracking().Where(e => e.ProsjektId == prosjektId)
            .Select(e => new { e.Id, Teiger = e.Teiger.Select(t => new { t.Id, t.Hentet }).ToList() }).ToListAsync(ct);
        var tekst = string.Join('|',
            deler.OrderBy(d => d.Id).Select(d => $"t{d.Id}:{d.Endret.UtcTicks}")
                .Concat(eiendommer.OrderBy(e => e.Id).Select(e =>
                    $"e{e.Id}:{string.Join(',', e.Teiger.OrderBy(t => t.Id).Select(t => $"{t.Id}@{t.Hentet.UtcTicks}"))}")));
        return Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(tekst)));
    }
}
