using System.Globalization;
using System.Text.Json;
using System.Text.Json.Serialization;
using Byggesok.Api.Eiendom;
using NetTopologySuite.Geometries;

namespace Byggesok.Api.MapServices;

public record Teig(
    Polygon Geometri, long LokalId, string? Nøyaktighetsklasse, DateOnly? KildeOppdatert,
    bool FlereMatrikkelenheter, bool UregistrertJordsameie);

/// <summary>Kartverkets eiendomstjeneste. Geometrien hentes i EPSG:25832.</summary>
public class EiendomClient(HttpClient klient)
{
    private static readonly GeometryFactory Fabrikk = new(new PrecisionModel(), 25832);

    private record Svar(List<Feature> Features);

    private record Feature(Geometry? Geometry, Egenskaper Properties);

    private record Geometry(string Type, JsonElement Coordinates);

    private record Egenskaper(
        string? Kommunenummer,
        int Gardsnummer,
        int Bruksnummer,
        int Festenummer,
        long Lokalid,
        [property: JsonPropertyName("nøyaktighetsklasseteig")] string? Nøyaktighetsklasse,
        string? Oppdateringsdato,
        bool? Teigmedflerematrikkelenheter,
        bool? Uregistrertjordsameie,
        double? MeterFraPunkt);

    public async Task<IReadOnlyList<Teig>> Teiger(
        string kommunenummer, int gnr, int bnr, int festenr, CancellationToken ct)
    {
        var url = $"geokoding?kommunenummer={kommunenummer}&gardsnummer={gnr}&bruksnummer={bnr}" +
                  "&omrade=true&utkoordsys=25832";
        if (festenr > 0) url += $"&festenummer={festenr}";

        var svar = await klient.Hent<Svar>(url, ct);

        try
        {
            // Uten festenummer i spørringen svarer tjenesten også med festegrunnene
            return svar.Features
                .Where(f => f.Properties.Festenummer == festenr)
                .SelectMany(f => Polygoner(f.Geometry).Select(polygon => new Teig(
                    polygon,
                    f.Properties.Lokalid,
                    f.Properties.Nøyaktighetsklasse,
                    DateOnly.TryParse(f.Properties.Oppdateringsdato?.Split('T')[0], out var dato) ? dato : null,
                    f.Properties.Teigmedflerematrikkelenheter ?? false,
                    f.Properties.Uregistrertjordsameie ?? false)))
                .ToList();
        }
        catch (Exception e) when (e is JsonException or InvalidOperationException or ArgumentException)
        {
            throw new SourceUnavailableException(e);
        }
    }

    /// <summary>Festenumrene det finnes teig for på et bruk. 0 er grunneiendommen.</summary>
    public async Task<IReadOnlyList<int>> Festenumre(
        string kommunenummer, int gnr, int bnr, int? festenr, CancellationToken ct)
    {
        var url = $"geokoding?kommunenummer={kommunenummer}&gardsnummer={gnr}&bruksnummer={bnr}&omrade=false";
        if (festenr > 0) url += $"&festenummer={festenr}";

        var svar = await klient.Hent<Svar>(url, ct);
        return svar.Features
            .Select(f => f.Properties.Festenummer)
            .Where(funnet => festenr is null || funnet == festenr)
            .Distinct()
            .ToList();
    }

    /// <summary>Matrikkelenhetene med teig på et punkt i EPSG:25832.</summary>
    public async Task<IReadOnlyList<Matrikkel>> PåPunkt(double ost, double nord, CancellationToken ct)
    {
        // Tjenesten krever radius på minst 1 meter, så naboer innenfor den siles bort
        var url = string.Create(CultureInfo.InvariantCulture,
            $"punkt/omrader?ost={ost}&nord={nord}&koordsys=25832&utkoordsys=25832&radius=1");

        var svar = await klient.Hent<Svar>(url, ct);
        return svar.Features
            .Select(f => f.Properties)
            .Where(p => p.MeterFraPunkt is null or 0 && p.Kommunenummer is not null && p.Gardsnummer > 0 && p.Bruksnummer > 0)
            .Select(p => new Matrikkel(p.Kommunenummer!, p.Gardsnummer, p.Bruksnummer, p.Festenummer))
            .Distinct()
            .ToList();
    }

    private static IEnumerable<Polygon> Polygoner(Geometry? geometri) => geometri?.Type switch
    {
        "Polygon" => [Polygon(geometri.Coordinates)],
        "MultiPolygon" => geometri.Coordinates.EnumerateArray().Select(Polygon),
        _ => [],
    };

    private static Polygon Polygon(JsonElement ringer)
    {
        var lineære = ringer.EnumerateArray()
            .Select(ring => Fabrikk.CreateLinearRing(
                ring.EnumerateArray().Select(p => new Coordinate(p[0].GetDouble(), p[1].GetDouble())).ToArray()))
            .ToArray();
        return Fabrikk.CreatePolygon(lineære[0], lineære[1..]);
    }
}
