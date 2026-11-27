using System.Net.Http.Json;

namespace Byggesok.Tests;

public class StatusTests(TestApp app) : IClassFixture<TestApp>
{
    [Fact]
    public async Task Status_bekrefter_database_med_PostGIS()
    {
        var status = await app.CreateClient().GetFromJsonAsync<Status>("/api/status");

        Assert.True(status!.Database);
        Assert.StartsWith("3.", status.PostgisVersjon);
    }

    private record Status(bool Database, string? PostgisVersjon);
}
