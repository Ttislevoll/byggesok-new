using Byggesok.Api.MapServices;

namespace Byggesok.Api.Eiendom;

public record Eiendomsoppslag(
    Matrikkel Matrikkel, string Kommunenavn, IReadOnlyList<string> Adresser, IReadOnlyList<Teig> Teiger);

/// <summary>Samler det kildene vet om en eiendom. Svikter én kilde, svikter hele oppslaget.</summary>
public class EiendomLookup(EiendomClient eiendommer, AddressClient adresser, KommuneClient kommuner)
{
    /// <returns>null når kilden ikke har noen teig for matrikkelnummeret.</returns>
    public async Task<Eiendomsoppslag?> Hent(Matrikkel m, CancellationToken ct)
    {
        var kommune = (await kommuner.Alle(ct)).FirstOrDefault(k => k.Kommunenummer == m.Kommunenummer);
        if (kommune is null) return null;

        var teiger = await eiendommer.Teiger(m.Kommunenummer, m.Gnr, m.Bnr, m.Festenr, ct);
        if (teiger.Count == 0) return null;

        var funnet = await adresser.ForEiendom(m.Kommunenummer, m.Gnr, m.Bnr, m.Festenr, ct);
        return new Eiendomsoppslag(m, kommune.Kommunenavn, funnet, teiger);
    }
}
