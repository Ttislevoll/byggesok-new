namespace Byggesok.Api.Prosjekter;

public class Prosjekt
{
    public Guid Id { get; set; }
    public required string Navn { get; set; }
    public string? Beskrivelse { get; set; }
    public required string Kommunenummer { get; set; }

    /// <summary>Uten innlogging er det én bruker, «lokal».</summary>
    public required string Eier { get; set; }

    public DateTimeOffset Opprettet { get; set; }
    public DateTimeOffset Endret { get; set; }
}
