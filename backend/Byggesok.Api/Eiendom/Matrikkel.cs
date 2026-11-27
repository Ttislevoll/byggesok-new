using System.ComponentModel.DataAnnotations;

namespace Byggesok.Api.Eiendom;

public record Matrikkel(
    [Required, RegularExpression(@"\d{4}")] string Kommunenummer,
    [Range(1, int.MaxValue)] int Gnr,
    [Range(1, int.MaxValue)] int Bnr,
    [Range(0, int.MaxValue)] int Festenr = 0);
