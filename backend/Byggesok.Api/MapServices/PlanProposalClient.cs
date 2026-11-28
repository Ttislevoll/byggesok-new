using System.Globalization;
using System.Text.Json;
using NetTopologySuite.Geometries;

namespace Byggesok.Api.MapServices;

/// <param name="Status">Koden fra kodelisten for planstatus.</param>
/// <param name="Område">Hele planområdet i EPSG:25832.</param>
public record Planområde(string? Kommunenummer, string? PlanId, string? Plannavn, string? Status, Geometry Område);

/// <summary>DiBKs WMS-tjenester for planforslag (NAP).</summary>
public class PlanProposalClient(HttpClient klient)
{
    public const string Kilde = "DiBK";

    /// <summary>Flest planområder tjenesten spørres om i ett punkt.</summary>
    public const int Maksantall = 50;

    private static readonly GeometryFactory Fabrikk = new(new PrecisionModel(), 25832);

    /// <summary>Planområdene i en tjeneste ved et punkt i EPSG:25832.</summary>
    public async Task<IReadOnlyList<Planområde>> VedPunkt(
        string tjeneste, string lag, Coordinate punkt, CancellationToken ct)
    {
        // 101 x 101 piksler på 1 m med punktet i midten. BUFFER dekker det som ligger mellom prøvepunktene
        var url = string.Create(CultureInfo.InvariantCulture,
            $"{tjeneste}?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetFeatureInfo&LAYERS={lag}&QUERY_LAYERS={lag}&STYLES=" +
            $"&CRS=EPSG:25832&BBOX={punkt.X - 50.5},{punkt.Y - 50.5},{punkt.X + 50.5},{punkt.Y + 50.5}" +
            $"&WIDTH=101&HEIGHT=101&I=50&J=50&INFO_FORMAT=application/json&FEATURE_COUNT={Maksantall}&BUFFER=20");
        try
        {
            using var svar = JsonDocument.Parse(await klient.GetStringAsync(url, ct));
            return svar.RootElement.GetProperty("features").EnumerateArray().Select(Les).ToList();
        }
        // Tjenesten melder feil som XML med status 200
        catch (Exception e) when (e is JsonException or KeyNotFoundException or InvalidOperationException
                                      or ArgumentException or IndexOutOfRangeException
                                  || SourceRequest.UtenSvar(e, ct))
        {
            throw new SourceUnavailableException(e, Kilde);
        }
    }

    private static Planområde Les(JsonElement feature)
    {
        var egenskaper = feature.GetProperty("properties");
        string? Tekst(string navn) =>
            egenskaper.TryGetProperty(navn, out var verdi) ? verdi.GetString() : null;

        return new Planområde(
            Tekst("arealplanId.kommunenummer"), Tekst("arealplanId.planidentifikasjon"),
            Tekst("plannavn"), Tekst("planstatus"), Område(feature.GetProperty("geometry")));
    }

    private static Geometry Område(JsonElement geometri)
    {
        var koordinater = geometri.GetProperty("coordinates");
        return geometri.GetProperty("type").GetString() switch
        {
            "Polygon" => Polygon(koordinater),
            "MultiPolygon" => Fabrikk.CreateMultiPolygon(koordinater.EnumerateArray().Select(Polygon).ToArray()),
            var type => throw new JsonException($"Ukjent geometritype {type}"),
        };
    }

    private static Polygon Polygon(JsonElement ringer)
    {
        var lineære = ringer.EnumerateArray()
            .Select(ring => Fabrikk.CreateLinearRing(
                ring.EnumerateArray().Select(p => new Coordinate(p[0].GetDouble(), p[1].GetDouble())).ToArray()))
            .ToArray();
        return Fabrikk.CreatePolygon(lineære[0], lineære[1..]);
    }
}
