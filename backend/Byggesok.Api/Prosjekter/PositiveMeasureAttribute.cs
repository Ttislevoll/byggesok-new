using System.ComponentModel.DataAnnotations;

namespace Byggesok.Api.Prosjekter;

/// <summary>Et oppgitt mål er større enn null, med maks ni sifre foran komma og to bak.</summary>
internal sealed class PositiveMeasureAttribute : ValidationAttribute
{
    public PositiveMeasureAttribute() : base("Et mål må være større enn null, med maks to desimaler") { }

    public override bool IsValid(object? value) =>
        value is null || value is decimal mål && mål > 0 && mål < 1_000_000_000 && decimal.Round(mål, 2) == mål;
}
