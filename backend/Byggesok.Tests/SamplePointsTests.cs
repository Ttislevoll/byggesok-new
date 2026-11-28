using Byggesok.Api.Plans;
using NetTopologySuite.Geometries;

namespace Byggesok.Tests;

public class SamplePointsTests
{
    [Fact]
    public async Task En_samling_med_flere_punkter_enn_grensen_gir_et_utvalg_av_dem()
    {
        var alle = Enumerable.Range(0, 100).Select(i => new Coordinate(i * 10, 0)).ToArray();
        var samling = new GeometryFactory().CreateMultiPointFromCoords(alle);

        // Et avvik ville vært en løkke uten slutt
        var punkter = await Task.Run(() => SamplePoints.For(samling)).WaitAsync(TimeSpan.FromSeconds(5));

        Assert.Equal(24, punkter.Distinct().Count());
        Assert.All(punkter, p => Assert.Contains(p, alle));
        // Spredt over hele samlingen, ikke bare begynnelsen
        Assert.True(punkter.Max(p => p.X) > 900);
    }
}
