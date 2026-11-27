using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Byggesok.Api.Database;

public record Status(bool Database, string? PostgisVersjon);

[ApiController]
[Route("api/status")]
public class StatusController(ByggesokDbContext db, ILogger<StatusController> logger) : ControllerBase
{
    [HttpGet]
    public async Task<Status> Get(CancellationToken ct)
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
    }
}
