namespace Byggesok.Api.Eiendom;

public static class BoundaryTolerance
{
    /// <summary>
    /// Slingringsmonnet mot teiggrenser. Tåler bare avrunding og sprekker mellom naboteiger,
    /// og er ingen sikkerhetsavstand.
    /// </summary>
    public const double Meter = 0.01;
}
