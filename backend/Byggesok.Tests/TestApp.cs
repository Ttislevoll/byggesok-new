using Byggesok.Api.Database;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Byggesok.Tests;

/// <summary>Kjører backend mot testdatabasen. Kan overstyres med BYGGESOK_TESTDB.</summary>
public class TestApp : WebApplicationFactory<Program>, IAsyncLifetime
{
    private static readonly string Tilkobling =
        Environment.GetEnvironmentVariable("BYGGESOK_TESTDB")
        ?? "Host=/var/run/postgresql;Database=byggesok_test";

    public FakeKartverket Kartverket { get; } = new();

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseSetting("ConnectionStrings:Byggesok", Tilkobling);
        // Testene skal ikke være avhengige av nettet
        builder.ConfigureTestServices(services => services.ConfigureHttpClientDefaults(
            klient => klient.ConfigurePrimaryHttpMessageHandler(() => Kartverket)));
    }

    public async Task InitializeAsync()
    {
        using var scope = Services.CreateScope();
        await scope.ServiceProvider.GetRequiredService<ByggesokDbContext>().Database.MigrateAsync();
    }

    Task IAsyncLifetime.DisposeAsync() => Task.CompletedTask;
}
