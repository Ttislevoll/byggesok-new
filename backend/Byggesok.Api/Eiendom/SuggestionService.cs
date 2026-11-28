using System.Collections.Concurrent;
using Byggesok.Api.MapServices;
using Byggesok.Api.Prosjekter;

namespace Byggesok.Api.Eiendom;

/// <summary>En berørt eiendom som ikke er i prosjektet.</summary>
/// <param name="Adresser">null når adressene ikke kunne hentes.</param>
/// <param name="Tiltaksdeler">Tiltaksdelene som berører eiendommen.</param>
public record Forslag(
    string Kommunenummer, int Gnr, int Bnr, int Festenr,
    IReadOnlyList<string>? Adresser, IReadOnlyList<Guid> Tiltaksdeler);

/// <param name="Ufullstendig">Det kan finnes flere berørte eiendommer enn dem i listen.</param>
public record Forslagsliste(IReadOnlyList<Forslag> Forslag, bool Ufullstendig);

/// <summary>Finner berørte eiendommer som mangler i et prosjekt.</summary>
public class SuggestionService(TeigClient teiger, AddressClient adresser)
{
    /// <param name="deler">Tiltaksdelene i prosjektet.</param>
    /// <param name="iProsjektet">Eiendommene som allerede er med.</param>
    public async Task<Forslagsliste> Finn(
        IReadOnlyList<Tiltaksdel> deler, IReadOnlySet<Matrikkel> iProsjektet, CancellationToken ct)
    {
        // Ett spørsmål per tiltaksdel, så det er kjent hvem som berører hva. null er et spørsmål uten svar.
        var treff = await SourceFanOut.SpørAlle(
            deler, (del, avbryt) => teiger.BerørteTeiger(del.Geometri, avbryt), ct);

        var berørt = deler
            .SelectMany((del, i) => (treff[i]?.Teiger ?? []).SelectMany(enheter => enheter).Select(m => (m, del.Id)))
            .Where(par => !iProsjektet.Contains(par.m))
            .GroupBy(par => par.m, par => par.Id)
            .OrderBy(g => g.Key.Gnr).ThenBy(g => g.Key.Bnr).ThenBy(g => g.Key.Festenr)
            .ThenBy(g => g.Key.Kommunenummer)
            .ToList();

        var funnet = new ConcurrentDictionary<Matrikkel, IReadOnlyList<string>>();
        await Parallel.ForEachAsync(berørt, SourceFanOut.Grense(ct), async (eiendom, avbryt) =>
        {
            var m = eiendom.Key;
            try
            {
                funnet[m] = await adresser.ForEiendom(m.Kommunenummer, m.Gnr, m.Bnr, m.Festenr, avbryt);
            }
            // Eiendommen foreslås likevel
            catch (SourceUnavailableException)
            {
            }
        });

        var forslag = berørt
            .Select(g => new Forslag(
                g.Key.Kommunenummer, g.Key.Gnr, g.Key.Bnr, g.Key.Festenr,
                funnet.GetValueOrDefault(g.Key), g.Distinct().ToList()))
            .ToList();
        return new Forslagsliste(forslag, treff.Any(t => t is null || t.Avkortet));
    }

}
