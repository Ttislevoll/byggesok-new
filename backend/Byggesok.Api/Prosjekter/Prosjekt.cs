namespace Byggesok.Api.Prosjekter;

public class Prosjekt
{
    public Guid Id { get; set; }
    public required string Navn { get; set; }
    public string? Beskrivelse { get; set; }

    /// <summary>Tomt til prosjektet har fått en eiendom.</summary>
    public string? Kommunenummer { get; set; }

    public string? Kommunenavn { get; set; }
    public List<ProsjektEiendom> Eiendommer { get; set; } = [];

    /// <summary>Uten innlogging er det én bruker, «lokal».</summary>
    public required string Eier { get; set; }

    public DateTimeOffset Opprettet { get; set; }
    public DateTimeOffset Endret { get; set; }
}
