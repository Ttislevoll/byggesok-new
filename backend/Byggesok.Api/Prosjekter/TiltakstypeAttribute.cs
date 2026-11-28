using System.ComponentModel.DataAnnotations;

namespace Byggesok.Api.Prosjekter;

/// <summary>En av tiltakstypene appen kjenner. Et utelatt felt godtas.</summary>
internal sealed class TiltakstypeAttribute : ValidationAttribute
{
    private static readonly string[] Typer = ["mur", "garasje", "tilbygg", "pergola", "balkong"];

    public TiltakstypeAttribute() : base("Ukjent tiltakstype") { }

    public override bool IsValid(object? value) => value is null || value is string type && Typer.Contains(type);
}
