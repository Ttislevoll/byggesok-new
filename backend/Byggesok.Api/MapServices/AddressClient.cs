namespace Byggesok.Api.MapServices;

public record Adresse(
    string Adressetekst, string? Postnummer, string? Poststed, string Kommunenummer,
    int Gardsnummer, int Bruksnummer, int Festenummer);

public record Adressetreff(int Antall, IReadOnlyList<Adresse> Adresser);

/// <summary>Kartverkets adressetjeneste.</summary>
public class AddressClient(HttpClient klient)
{
    private record Svar(Metadata Metadata, List<Adresse> Adresser);

    private record Metadata(int TotaltAntallTreff);

    public async Task<Adressetreff> Søk(string tekst, string? kommunenummer, int antall, CancellationToken ct)
    {
        // Tjenesten gir ingen treff på halve ord uten jokertegn
        var sok = char.IsLetterOrDigit(tekst[^1]) ? tekst + "*" : tekst;
        var url = $"sok?sok={Uri.EscapeDataString(sok)}&treffPerSide={antall}";
        if (kommunenummer is not null) url += $"&kommunenummer={Uri.EscapeDataString(kommunenummer)}";

        var svar = await klient.Hent<Svar>(url, ct);
        return new Adressetreff(svar.Metadata.TotaltAntallTreff, svar.Adresser);
    }

    /// <summary>Adresser på et gnr/bnr i hele landet.</summary>
    public async Task<Adressetreff> ForMatrikkel(int gnr, int bnr, int? festenr, int antall, CancellationToken ct)
    {
        var url = $"sok?gardsnummer={gnr}&bruksnummer={bnr}&treffPerSide={antall}";
        if (festenr is not null) url += $"&festenummer={festenr}";

        var svar = await klient.Hent<Svar>(url, ct);
        return new Adressetreff(svar.Metadata.TotaltAntallTreff, svar.Adresser);
    }

    /// <summary>Alle adresser på et bruk i en kommune, festegrunnenes medregnet.</summary>
    public async Task<IReadOnlyList<Adresse>> AlleForBruk(
        string kommunenummer, int gnr, int bnr, CancellationToken ct)
    {
        const int sidestørrelse = 1000;
        var adresser = new List<Adresse>();
        for (var side = 0; ; side++)
        {
            var svar = await klient.Hent<Svar>(
                $"sok?kommunenummer={kommunenummer}&gardsnummer={gnr}&bruksnummer={bnr}" +
                $"&treffPerSide={sidestørrelse}&side={side}", ct);
            adresser.AddRange(svar.Adresser);
            if (svar.Adresser.Count < sidestørrelse) break;
        }

        // Filtreres her også, så bare dette bruket er med
        return adresser.Where(a => a.Gardsnummer == gnr && a.Bruksnummer == bnr).ToList();
    }

    /// <summary>Alle adressene til en matrikkelenhet.</summary>
    public async Task<IReadOnlyList<string>> ForEiendom(
        string kommunenummer, int gnr, int bnr, int festenr, CancellationToken ct) =>
        // Uten filteret kommer festegrunnenes adresser med
        (await AlleForBruk(kommunenummer, gnr, bnr, ct))
            .Where(a => a.Festenummer == festenr)
            .Select(a => a.Adressetekst)
            .Distinct()
            .Order(StringComparer.Create(new System.Globalization.CultureInfo("nb-NO"), System.Globalization.CompareOptions.NumericOrdering))
            .ToList();
}
