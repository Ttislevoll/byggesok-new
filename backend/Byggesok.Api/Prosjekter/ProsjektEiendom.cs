using Byggesok.Api.Eiendom;

namespace Byggesok.Api.Prosjekter;

public class ProsjektEiendom
{
    public Guid Id { get; set; }
    public Guid ProsjektId { get; set; }

    /// <summary>Ligger også her, så kommunekryssende prosjekter kan støttes senere.</summary>
    public required string Kommunenummer { get; set; }

    public int Gnr { get; set; }
    public int Bnr { get; set; }

    /// <summary>0 for grunneiendom.</summary>
    public int Festenr { get; set; }

    public List<string> Adresser { get; set; } = [];

    /// <summary>Hvordan eiendommen kom inn i prosjektet: søk, kart eller forslag.</summary>
    public required string Kilde { get; set; }

    public DateTimeOffset LagtTil { get; set; }
    public List<Teigkopi> Teiger { get; set; } = [];

    public Matrikkel Matrikkel() => new(Kommunenummer, Gnr, Bnr, Festenr);
}
