using NetTopologySuite.Geometries;

namespace Byggesok.Api.Eiendom;

/// <param name="Koordinater">Ringer som i GeoJSON, i EPSG:25832.</param>
public record TeigSvar(
    double[][][] Koordinater, string? Nøyaktighetsklasse, bool FlereMatrikkelenheter, bool UregistrertJordsameie)
{
    public static double[][][] Ringer(Polygon polygon) =>
        new[] { polygon.ExteriorRing }
            .Concat(polygon.InteriorRings)
            .Select(ring => ring.Coordinates.Select(c => new[] { c.X, c.Y }).ToArray())
            .ToArray();
}
