using Microsoft.EntityFrameworkCore;

namespace Byggesok.Api.Database;

public record Status(bool Database, string? PostgisVersjon);

public static class StatusEndepunkt
{
    public static void MapStatus(this IEndpointRouteBuilder app) =>
        app.MapGet("/api/status", async (ByggesokDbContext db, ILogger<Status> logger, CancellationToken ct) =>
        {
            try
            {
                var versjon = await db.Database
                    .SqlQuery<string>($"SELECT extversion AS \"Value\" FROM pg_extension WHERE extname = 'postgis'")
                    .SingleOrDefaultAsync(ct);

                return new Status(true, versjon);
            }
            catch (Exception e) when (e is not OperationCanceledException)
            {
                logger.LogError(e, "Får ikke kontakt med databasen");
                return new Status(false, null);
            }
        });
}
