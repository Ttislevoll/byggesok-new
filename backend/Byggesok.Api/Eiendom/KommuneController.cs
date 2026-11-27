using Byggesok.Api.MapServices;
using Microsoft.AspNetCore.Mvc;

namespace Byggesok.Api.Eiendom;

[ApiController]
[Route("api/kommuner")]
public class KommuneController(KommuneClient kommuner) : ControllerBase
{
    [HttpGet]
    public Task<IReadOnlyList<Kommune>> Liste(CancellationToken ct) => kommuner.Alle(ct);
}
