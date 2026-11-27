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

    // Oppgitte mål og egenskaper: skrevet inn av brukeren, aldri beregnet fra tegningen
    public decimal? OppgittLengde { get; set; }
    public decimal? OppgittHøyde { get; set; }
    public decimal? OppgittGrunnflate { get; set; }
    public string? Murtype { get; set; }
    public string? Materiale { get; set; }

    /// <summary>Internt notat som aldri går ut av appen.</summary>
    public string? Merknad { get; set; }

    /// <summary>Punkt, linje eller flate i EPSG:25832, slik den ble tegnet.</summary>
    public required Geometry Geometri { get; set; }

    public DateTimeOffset Opprettet { get; set; }
    public DateTimeOffset Endret { get; set; }
}
