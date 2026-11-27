using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;

namespace Byggesok.Api.MapServices;

public class SourceUnavailableHandler(ILogger<SourceUnavailableHandler> logger) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(HttpContext context, Exception exception, CancellationToken ct)
    {
        if (exception is not SourceUnavailableException) return false;

        logger.LogWarning(exception, "En offentlig tjeneste svarer ikke");
        context.Response.StatusCode = StatusCodes.Status502BadGateway;
        await context.Response.WriteAsJsonAsync(
            new ProblemDetails { Status = StatusCodes.Status502BadGateway, Title = exception.Message }, ct);
        return true;
    }
}
