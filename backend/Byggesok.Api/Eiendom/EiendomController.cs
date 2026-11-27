using System.ComponentModel.DataAnnotations;
using Byggesok.Api.MapServices;
using Microsoft.AspNetCore.Mvc;

namespace Byggesok.Api.Eiendom;

public record OppslagSvar(
    string Kommunenummer, string Kommunenavn, int Gnr, int Bnr, int Festenr,
    IReadOnlyList<string> Adresser, IReadOnlyList<TeigSvar> Teiger);

public record AdresseSvar(
    string Adressetekst, string? Postnummer, string? Poststed, string Kommunenummer, int Gnr, int Bnr, int Festenr);

public record SøkSvar(int Antall, IReadOnlyList<AdresseSvar> Treff);

[ApiController]
[Route("api/eiendommer")]
public class EiendomController(EiendomLookup oppslag, AddressClient adresser) : ControllerBase
{
    private const int MaksTreff = 20;

    [HttpGet("adresser")]
    public async Task<SøkSvar> Søk(
        [Required, MinLength(3), MaxLength(200)] string sok,
        [RegularExpression(@"\d{4}")] string? kommunenummer,
        CancellationToken ct)
    {
        var treff = await adresser.Søk(sok.Trim(), kommunenummer, MaksTreff, ct);
        return new SøkSvar(treff.Antall, treff.Adresser
            .Select(a => new AdresseSvar(
                a.Adressetekst, a.Postnummer, a.Poststed, a.Kommunenummer,
                a.Gardsnummer, a.Bruksnummer, a.Festenummer))
            .ToList());
    }

    [HttpGet("{Kommunenummer}/{Gnr:int}/{Bnr:int}/{Festenr:int}")]
    public async Task<ActionResult<OppslagSvar>> Hent([FromRoute] Matrikkel matrikkel, CancellationToken ct)
    {
        if (await oppslag.Hent(matrikkel, ct) is not { } funnet)
            return Problem(statusCode: StatusCodes.Status404NotFound, title: "Fant ingen teiggrense");

        return new OppslagSvar(
            matrikkel.Kommunenummer, funnet.Kommunenavn, matrikkel.Gnr, matrikkel.Bnr, matrikkel.Festenr,
            funnet.Adresser,
            funnet.Teiger
                .Select(t => new TeigSvar(
                    TeigSvar.Ringer(t.Geometri), t.Nøyaktighetsklasse, t.FlereMatrikkelenheter,
                    t.UregistrertJordsameie))
                .ToList());
    }
}
