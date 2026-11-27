using System.Text.Json;
using NetTopologySuite.Geometries;

namespace Byggesok.Api.Prosjekter;

/// <summary>Geometrien slik den går mellom frontend og backend. Koordinatene rundes aldri av.</summary>
/// <param name="Type">punkt, linje eller flate.</param>
/// <param name="Koordinater">Som i GeoJSON, i EPSG:25832.</param>
public record TiltaksdelGeometry(string Type, JsonElement Koordinater)
{
    private const int Srid = 25832;
    private static readonly GeometryFactory Fabrikk = new(new PrecisionModel(), Srid);

    /// <summary>Geometrien, eller hvorfor den ikke kan lagres.</summary>
    public (Geometry? Geometri, string? Feil) TilGeometri()
    {
        const string ugyldig = "Ugyldig geometri";
        try
        {
            switch (Type)
            {
                case "punkt":
                    return (Fabrikk.CreatePoint(Les(Koordinater)), null);
                case "linje":
                    var punkter = LesListe(Koordinater);
                    return punkter.Distinct().Count() < 2
                        ? (null, ugyldig)
                        : (Fabrikk.CreateLineString(punkter), null);
                case "flate":
                    if (Koordinater.GetArrayLength() != 1) return (null, "En flate kan ikke ha hull");
                    var flate = Fabrikk.CreatePolygon(LesListe(Koordinater[0]));
                    // En tom ring er «gyldig» for NTS
                    if (flate.IsEmpty) return (null, ugyldig);
                    return flate.IsValid ? (flate, null) : (null, "Flaten har kanter som krysser hverandre");
                default:
                    return (null, ugyldig);
            }
        }
        // Feil form på tallene, eller en ring som ikke er lukket
        catch (Exception e) when (e is InvalidOperationException or ArgumentException or FormatException)
        {
            return (null, ugyldig);
        }
    }

    public static TiltaksdelGeometry Fra(Geometry geometri) => geometri switch
    {
        Point p => new("punkt", Json(Par(p.Coordinate))),
        LineString l => new("linje", Json(l.Coordinates.Select(Par))),
        Polygon f => new("flate", Json(new[] { f.ExteriorRing.Coordinates.Select(Par) })),
        _ => throw new NotSupportedException(geometri.GeometryType),
    };

    private static Coordinate[] LesListe(JsonElement liste) => liste.EnumerateArray().Select(Les).ToArray();

    private static Coordinate Les(JsonElement par)
    {
        if (par.GetArrayLength() != 2) throw new FormatException();
        var (øst, nord) = (par[0].GetDouble(), par[1].GetDouble());
        return double.IsFinite(øst) && double.IsFinite(nord) ? new Coordinate(øst, nord) : throw new FormatException();
    }

    private static double[] Par(Coordinate c) => [c.X, c.Y];

    private static JsonElement Json<T>(T verdi) => JsonSerializer.SerializeToElement(verdi);
}
