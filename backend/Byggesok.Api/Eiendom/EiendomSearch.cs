using System.Text.RegularExpressions;
using Byggesok.Api.MapServices;

namespace Byggesok.Api.Eiendom;

/// <param name="Adressetekst">null for en eiendom uten adresse.</param>
public record AdresseSvar(
    string? Adressetekst, string? Postnummer, string? Poststed, string Kommunenummer, int Gnr, int Bnr, int Festenr)
{
    public static AdresseSvar Fra(Adresse a) =>
        new(a.Adressetekst, a.Postnummer, a.Poststed, a.Kommunenummer, a.Gardsnummer, a.Bruksnummer, a.Festenummer);
}

/// <param name="Merknad">Forklaring på hvorfor noe kan mangle i trefflisten.</param>
public record SøkSvar(int Antall, IReadOnlyList<AdresseSvar> Treff, string? Merknad = null);

/// <summary>Søk på adresse, eller på gnr/bnr skrevet som 8/900, 8/900/1 eller 4627-8/900.</summary>
public partial class EiendomSearch(AddressClient adresser, EiendomClient eiendommer, KommuneClient kommuner)
{
    private const int MaksTreff = 20;

    [GeneratedRegex(@"^(?:(?<kommune>\d{4})-)?(?<gnr>\d+)/(?<bnr>\d+)(?:/(?<festenr>\d+))?$")]
    private static partial Regex Matrikkelnummer();

    private record Spørring(string? Kommunenummer, int Gnr, int Bnr, int? Festenr);

    public async Task<SøkSvar> Søk(string tekst, string? kommunenummer, CancellationToken ct)
    {
        if (Tolk(tekst) is not { } m)
        {
            var treff = await adresser.Søk(tekst, kommunenummer, MaksTreff, ct);
            return new(treff.Antall, treff.Adresser.Select(AdresseSvar.Fra).ToList());
        }

        if (m.Kommunenummer is not null && kommunenummer is not null && m.Kommunenummer != kommunenummer)
            return new(0, [], "Eiendommen ligger i en annen kommune enn prosjektet.");

        return (m.Kommunenummer ?? kommunenummer) is { } kommune
            ? await IKommune(kommune, m, ct)
            : await ILandet(m, ct);
    }

    private static Spørring? Tolk(string tekst)
    {
        var treff = Matrikkelnummer().Match(tekst);
        if (!treff.Success) return null;
        if (!int.TryParse(treff.Groups["gnr"].Value, out var gnr) ||
            !int.TryParse(treff.Groups["bnr"].Value, out var bnr))
            return null;

        int? festenr = null;
        if (treff.Groups["festenr"] is { Success: true } gruppe)
        {
            if (!int.TryParse(gruppe.Value, out var verdi)) return null;
            festenr = verdi;
        }
        var kommune = treff.Groups["kommune"] is { Success: true } k ? k.Value : null;
        return new(kommune, gnr, bnr, festenr);
    }

    private async Task<SøkSvar> ILandet(Spørring m, CancellationToken ct)
    {
        var funnet = await adresser.ForMatrikkel(m.Gnr, m.Bnr, m.Festenr, MaksTreff, ct);
        return new(
            funnet.Antall,
            funnet.Adresser.Select(AdresseSvar.Fra).ToList(),
            "Eiendommer uten adresse vises ikke her. Skriv kommunenummeret foran, " +
            $"som i 4627-{m.Gnr}/{m.Bnr} for Askøy.");
    }

    /// <summary>Med kjent kommune tas også eiendommene uten adresse med, funnet gjennom teigene.</summary>
    private async Task<SøkSvar> IKommune(string kommunenummer, Spørring m, CancellationToken ct)
    {
        if ((await kommuner.Alle(ct)).All(k => k.Kommunenummer != kommunenummer)) return new(0, []);

        var adressert = (await adresser.AlleForBruk(kommunenummer, m.Gnr, m.Bnr, ct))
            .Where(a => m.Festenr is null || a.Festenummer == m.Festenr)
            .ToList();
        var uadressert = (await eiendommer.Festenumre(kommunenummer, m.Gnr, m.Bnr, m.Festenr, ct))
            .Where(festenr => adressert.All(a => a.Festenummer != festenr))
            .Order()
            .Select(festenr => new AdresseSvar(null, null, null, kommunenummer, m.Gnr, m.Bnr, festenr));

        // Eiendommene uten adresse først, så de ikke faller utenfor de første treffene
        var alle = uadressert.Concat(adressert.Select(AdresseSvar.Fra)).ToList();
        return new(alle.Count, alle.Take(MaksTreff).ToList());
    }
}
