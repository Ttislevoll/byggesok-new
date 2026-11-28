using Byggesok.Api.Database;
using Microsoft.EntityFrameworkCore;
using NetTopologySuite.Geometries;
using NetTopologySuite.Geometries.Prepared;
using NetTopologySuite.Operation.Union;

namespace Byggesok.Api.Prosjekter;

/// <summary>Området prosjektets lagrede teigkopier dekker til sammen.</summary>
public class TeigkopiCoverage
{
    /// <summary>
    /// Meter. Bare slingringsmonn for avrunding og sprekker mellom naboteiger, ikke en sikkerhetsavstand.
    /// </summary>
    private const double Toleranse = 0.01;

    private readonly IPreparedGeometry? dekket;

    private TeigkopiCoverage(IReadOnlyCollection<Geometry> teiger)
    {
        if (teiger.Count == 0) return;
        dekket = PreparedGeometryFactory.Prepare(
            UnaryUnionOp.Union(teiger.Select(t => t.Buffer(Toleranse)).ToList()));
    }

    public static async Task<TeigkopiCoverage> ForProsjekt(ByggesokDbContext db, Guid prosjektId, CancellationToken ct) =>
        new(await db.Set<ProsjektEiendom>()
            .AsNoTracking()
            .Where(e => e.ProsjektId == prosjektId)
            .SelectMany(e => e.Teiger)
            .Select(t => t.Geometri)
            .ToListAsync(ct));

    /// <summary>Uten teigkopier er ingenting utenfor.</summary>
    public bool Utenfor(Geometry geometri) => dekket is not null && !dekket.Covers(geometri);
}
