using System.Net;
using System.Text;
using System.Web;

namespace Byggesok.Tests;

/// <summary>Svarer i stedet for Kartverket, med lagrede svar fra de ekte tjenestene.</summary>
public class FakeKartverket : HttpMessageHandler
{
    public bool AdresserSvikter { get; set; }
    public List<Uri> Kall { get; } = [];

    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
    {
        var url = request.RequestUri!;
        Kall.Add(url);
        var spørring = HttpUtility.ParseQueryString(url.Query);
        var matrikkel = $"{spørring["kommunenummer"]}-{spørring["gardsnummer"]}-{spørring["bruksnummer"]}";

        if (url.AbsolutePath.EndsWith("fylkerkommuner")) return Svar(Fil("kommuner"));
        if (url.AbsolutePath.EndsWith("punkt/omrader"))
            return Svar(Fil($"punkt-{spørring["ost"]}-{spørring["nord"]}")
                        ?? """{"features":[],"type":"FeatureCollection"}""");
        if (url.AbsolutePath.EndsWith("geokoding"))
            return Svar(Fil($"teig-{matrikkel}") ?? """{"features":[],"type":"FeatureCollection"}""");

        if (AdresserSvikter) return Task.FromResult(new HttpResponseMessage(HttpStatusCode.ServiceUnavailable));
        var nøkkel = spørring["sok"] is not null ? "4627-8-900"
            : spørring["kommunenummer"] is null ? $"alle-{spørring["gardsnummer"]}-{spørring["bruksnummer"]}"
            : matrikkel;
        return Svar(
            Fil($"adresser-{nøkkel}")
            ?? """{"metadata":{"totaltAntallTreff":0},"adresser":[]}""");
    }

    private static string? Fil(string navn)
    {
        var sti = Path.Combine(AppContext.BaseDirectory, "Fixtures", navn + ".json");
        return File.Exists(sti) ? File.ReadAllText(sti) : null;
    }

    private static Task<HttpResponseMessage> Svar(string? json) =>
        Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK)
        {
            Content = new StringContent(json!, Encoding.UTF8, "application/json"),
        });
}
