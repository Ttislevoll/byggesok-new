using NetTopologySuite.Geometries;
using NetTopologySuite.Geometries.Prepared;
using NetTopologySuite.LinearReferencing;

namespace Byggesok.Api.Plans;

/// <summary>Punktene en geometri (meter) sjekkes i, siden tjenesten bare kan spørres om punkter.</summary>
public static class SamplePoints
{
    /// <summary>Avstanden mellom prøvene, så sant geometrien ikke er stor.</summary>
    private const double Avstand = 25;

    private const int Maksantall = 24;

    public static IReadOnlyList<Coordinate> For(Geometry geometri)
    {
        // Starter nær målet, så en stor flate ikke gir et enormt rutenett
        var avstand = new[] { Avstand, geometri.Length / Maksantall, Math.Sqrt(geometri.Area / Maksantall) }.Max();
        while (true)
        {
            var punkter = MedAvstand(geometri, avstand).ToList();
            if (punkter.Count <= Maksantall) return punkter;
            // Større avstand hjelper ikke når den alt er større enn hele geometrien
            if (avstand > geometri.EnvelopeInternal.Diameter) return Utvalg(punkter);
            avstand *= 1.5;
        }
    }

    /// <summary>Maksantallet med punkter, jevnt fordelt i listen.</summary>
    private static List<Coordinate> Utvalg(List<Coordinate> punkter) =>
        Enumerable.Range(0, Maksantall).Select(i => punkter[i * punkter.Count / Maksantall]).ToList();

    private static IEnumerable<Coordinate> MedAvstand(Geometry geometri, double avstand) => geometri switch
    {
        LineString linje => Langs(linje, avstand),
        Polygon flate => Langs(flate.ExteriorRing, avstand)
            .Concat(Inni(flate, avstand))
            // Små flater får ikke noe punkt fra rutenettet
            .Append(flate.InteriorPoint.Coordinate),
        _ => geometri.Coordinates,
    };

    private static IEnumerable<Coordinate> Langs(LineString linje, double avstand)
    {
        var indeks = new LengthIndexedLine(linje);
        var deler = Math.Max(1, (int)Math.Ceiling(linje.Length / avstand));
        return Enumerable.Range(0, deler + 1).Select(i => indeks.ExtractPoint(linje.Length * i / deler));
    }

    private static IEnumerable<Coordinate> Inni(Polygon flate, double avstand)
    {
        var forberedt = PreparedGeometryFactory.Prepare(flate);
        var ramme = flate.EnvelopeInternal;
        for (var x = ramme.MinX + avstand / 2; x < ramme.MaxX; x += avstand)
        for (var y = ramme.MinY + avstand / 2; y < ramme.MaxY; y += avstand)
        {
            var punkt = new Coordinate(x, y);
            if (forberedt.Contains(flate.Factory.CreatePoint(punkt))) yield return punkt;
        }
    }
}
