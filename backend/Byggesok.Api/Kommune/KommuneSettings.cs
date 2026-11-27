namespace Byggesok.Api.Kommune;

/// <summary>Kommunen appen er satt opp for. Leses fra seksjonen «Kommune» i appsettings.</summary>
public class KommuneSettings
{
    [System.ComponentModel.DataAnnotations.Required]
    public string Nummer { get; set; } = "";

    [System.ComponentModel.DataAnnotations.Required]
    public string Navn { get; set; } = "";

    /// <summary>
    /// Startpunkt for kartet, øst og nord i EPSG:25832. For Askøy er det «punktIOmrade» fra
    /// ws.geonorge.no/kommuneinfo/v1/kommuner/4627.
    /// </summary>
    [System.ComponentModel.DataAnnotations.Required, System.ComponentModel.DataAnnotations.Length(2, 2)]
    public double[] Senter { get; set; } = [];
}
