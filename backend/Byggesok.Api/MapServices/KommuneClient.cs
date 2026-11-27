namespace Byggesok.Api.MapServices;

public record Kommune(string Kommunenummer, string Kommunenavn, string Fylkesnavn);

/// <summary>Kartverkets kommuneinformasjon.</summary>
public class KommuneClient(HttpClient klient)
{
    private record Fylke(string Fylkesnavn, List<KommuneIFylke> Kommuner);

    private record KommuneIFylke(string Kommunenummer, string KommunenavnNorsk);

    public async Task<IReadOnlyList<Kommune>> Alle(CancellationToken ct)
    {
        var fylker = await klient.Hent<List<Fylke>>("fylkerkommuner", ct);
        return fylker
            .SelectMany(f => f.Kommuner.Select(k => new Kommune(k.Kommunenummer, k.KommunenavnNorsk, f.Fylkesnavn)))
            .OrderBy(k => k.Kommunenavn, StringComparer.Create(new System.Globalization.CultureInfo("nb-NO"), false))
            .ToList();
    }
}
