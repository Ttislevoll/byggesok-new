using System.ComponentModel.DataAnnotations;
using Byggesok.Api.Eiendom;

namespace Byggesok.Api.Prosjekter;

public record Avslag(int Status, string Melding);

/// <summary>En eiendom som skal inn i et prosjekt.</summary>
/// <param name="Kilde">Hvordan den ble valgt.</param>
public record NyEiendom(
    [Required, RegularExpression(@"\d{4}")] string Kommunenummer,
    [Range(1, int.MaxValue)] int Gnr,
    [Range(1, int.MaxValue)] int Bnr,
    [Range(0, int.MaxValue)] int Festenr = 0,
    [AllowedValues("søk", "kart", "forslag")] string Kilde = "søk")
{
    public Matrikkel Matrikkel() => new(Kommunenummer, Gnr, Bnr, Festenr);
}

/// <summary>Reglene for å legge en eiendom til et prosjekt. Lagrer ikke selv.</summary>
public class ProsjektEiendomService(EiendomLookup oppslag)
{
    public async Task<(ProsjektEiendom? Eiendom, Avslag? Avslag)> LeggTil(
        Prosjekt prosjekt, NyEiendom ny, CancellationToken ct)
    {
        var m = ny.Matrikkel();
        if (prosjekt.Kommunenummer is not null && prosjekt.Kommunenummer != m.Kommunenummer)
            return (null, new(StatusCodes.Status409Conflict, "Eiendommen ligger i en annen kommune enn prosjektet"));

        if (prosjekt.Eiendommer.Any(e => e.Gnr == m.Gnr && e.Bnr == m.Bnr && e.Festenr == m.Festenr
                                         && e.Kommunenummer == m.Kommunenummer))
            return (null, new(StatusCodes.Status409Conflict, "Eiendommen ligger allerede i prosjektet"));

        if (await oppslag.Hent(m, ct) is not { } funnet)
            return (null, new(StatusCodes.Status404NotFound, "Fant ingen teiggrense"));

        var nå = DateTimeOffset.UtcNow;
        var eiendom = new ProsjektEiendom
        {
            Kommunenummer = m.Kommunenummer,
            Gnr = m.Gnr,
            Bnr = m.Bnr,
            Festenr = m.Festenr,
            Adresser = [.. funnet.Adresser],
            Kilde = ny.Kilde,
            LagtTil = nå,
            Teiger = funnet.Teiger
                .Select(t => new Teigkopi
                {
                    Geometri = t.Geometri,
                    Hentet = nå,
                    Kilde = "Kartverket eiendom/v1",
                    LokalId = t.LokalId,
                    Nøyaktighetsklasse = t.Nøyaktighetsklasse,
                    KildeOppdatert = t.KildeOppdatert,
                    FlereMatrikkelenheter = t.FlereMatrikkelenheter,
                    UregistrertJordsameie = t.UregistrertJordsameie,
                })
                .ToList(),
        };
        prosjekt.Kommunenummer = m.Kommunenummer;
        prosjekt.Kommunenavn = funnet.Kommunenavn;
        prosjekt.Endret = nå;
        prosjekt.Eiendommer.Add(eiendom);
        return (eiendom, null);
    }
}
