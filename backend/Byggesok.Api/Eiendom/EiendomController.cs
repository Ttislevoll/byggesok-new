using System.ComponentModel.DataAnnotations;
using Byggesok.Api.MapServices;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.ModelBinding;

namespace Byggesok.Api.Eiendom;

public record OppslagSvar(
    string Kommunenummer, string Kommunenavn, int Gnr, int Bnr, int Festenr,
    IReadOnlyList<string> Adresser, IReadOnlyList<TeigSvar> Teiger);

[ApiController]
[Route("api/eiendommer")]
public class EiendomController(EiendomLookup oppslag, EiendomSearch søk, EiendomClient eiendommer) : ControllerBase
{
    [HttpGet("adresser")]
    public Task<SøkSvar> Søk(
        [Required, MinLength(3), MaxLength(200)] string sok,
        [RegularExpression(@"\d{4}")] string? kommunenummer,
        CancellationToken ct) => søk.Søk(sok.Trim(), kommunenummer, ct);

    /// <summary>Eiendommene på et punkt i EPSG:25832.</summary>
    [HttpGet("punkt")]
    public async Task<IReadOnlyList<OppslagSvar>> PåPunkt(
        [BindRequired] double ost, [BindRequired] double nord, CancellationToken ct)
    {
        var svar = new List<OppslagSvar>();
        foreach (var matrikkel in await eiendommer.PåPunkt(ost, nord, ct))
            if (await oppslag.Hent(matrikkel, ct) is { } funnet)
                svar.Add(Svar(funnet));
        return svar;
    }

    [HttpGet("{Kommunenummer}/{Gnr:int}/{Bnr:int}/{Festenr:int}")]
    public async Task<ActionResult<OppslagSvar>> Hent([FromRoute] Matrikkel matrikkel, CancellationToken ct)
    {
        if (await oppslag.Hent(matrikkel, ct) is not { } funnet)
            return Problem(statusCode: StatusCodes.Status404NotFound, title: "Fant ingen teiggrense");

        return Svar(funnet);
    }

    private static OppslagSvar Svar(Eiendomsoppslag funnet) => new(
        funnet.Matrikkel.Kommunenummer, funnet.Kommunenavn, funnet.Matrikkel.Gnr, funnet.Matrikkel.Bnr,
        funnet.Matrikkel.Festenr, funnet.Adresser,
        funnet.Teiger
            .Select(t => new TeigSvar(
                TeigSvar.Ringer(t.Geometri), t.Nøyaktighetsklasse, t.FlereMatrikkelenheter,
                t.UregistrertJordsameie))
            .ToList());
}
