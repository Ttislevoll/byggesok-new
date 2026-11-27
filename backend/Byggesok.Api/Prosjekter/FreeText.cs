namespace Byggesok.Api.Prosjekter;

internal static class FreeText
{
    /// <summary>Fritekst uten innhold lagres som ingenting.</summary>
    public static string? Rens(string? tekst) => string.IsNullOrWhiteSpace(tekst) ? null : tekst.Trim();
}
