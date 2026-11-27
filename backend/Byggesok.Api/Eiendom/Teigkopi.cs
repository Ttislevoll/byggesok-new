using NetTopologySuite.Geometries;

namespace Byggesok.Api.Eiendom;

/// <summary>En teig slik kilden viste den da den ble hentet.</summary>
public class Teigkopi
{
    public Guid Id { get; set; }
    public Guid ProsjektEiendomId { get; set; }

    /// <summary>EPSG:25832</summary>
    public required Polygon Geometri { get; set; }

    public DateTimeOffset Hentet { get; set; }
    public required string Kilde { get; set; }
    public long LokalId { get; set; }

    /// <summary>Kildens egen klasse, uten tolkning.</summary>
    public string? Nøyaktighetsklasse { get; set; }

    public DateOnly? KildeOppdatert { get; set; }
    public bool FlereMatrikkelenheter { get; set; }
    public bool UregistrertJordsameie { get; set; }
}
