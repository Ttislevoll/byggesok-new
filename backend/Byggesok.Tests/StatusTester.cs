using System.Net.Http.Json;
using Byggesok.Api.Database;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Byggesok.Tests;

public class StatusTester(TestApp app) : IClassFixture<TestApp>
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

/// <summary>Kjører backend mot testdatabasen. Kan overstyres med BYGGESOK_TESTDB.</summary>
public class TestApp : WebApplicationFactory<Program>, IAsyncLifetime
{
    private static readonly string Tilkobling =
        Environment.GetEnvironmentVariable("BYGGESOK_TESTDB")
        ?? "Host=/var/run/postgresql;Database=byggesok_test";

    protected override void ConfigureWebHost(IWebHostBuilder builder) =>
        builder.UseSetting("ConnectionStrings:Byggesok", Tilkobling);

    public async Task InitializeAsync()
    {
        using var scope = Services.CreateScope();
        await scope.ServiceProvider.GetRequiredService<ByggesokDbContext>().Database.MigrateAsync();
    }

    Task IAsyncLifetime.DisposeAsync() => Task.CompletedTask;
}
