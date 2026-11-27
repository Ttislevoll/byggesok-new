using NetTopologySuite.Geometries;

namespace Byggesok.Api.Prosjekter;

/// <summary>Én planlagt ting tegnet på kartet.</summary>
public class Tiltaksdel
{
    public Guid Id { get; set; }
    public Guid ProsjektId { get; set; }
    public required string Tiltakstype { get; set; }
    public required string Navn { get; set; }
    public string? Beskrivelse { get; set; }

    /// <summary>Punkt, linje eller flate i EPSG:25832, slik den ble tegnet.</summary>
    public required Geometry Geometri { get; set; }

    public DateTimeOffset Opprettet { get; set; }
    public DateTimeOffset Endret { get; set; }
}
