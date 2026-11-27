using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;

namespace Byggesok.Api.Kommune;

[ApiController]
[Route("api/kommune")]
public class KommuneController(IOptions<KommuneSettings> kommune) : ControllerBase
{
    [HttpGet]
    public KommuneSettings Get() => kommune.Value;
}
