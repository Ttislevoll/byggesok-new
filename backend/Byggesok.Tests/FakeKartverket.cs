using System.Collections.Concurrent;
using System.Net;
using System.Text;
using System.Web;

namespace Byggesok.Tests;

/// <summary>Svarer i stedet for Kartverket, med lagrede svar fra de ekte tjenestene.</summary>
public class FakeKartverket : HttpMessageHandler
{
    public bool AdresserSvikter { get; set; }
    public List<Uri> Kall { get; } = [];

    /// <summary>WFS-tjenestens svar, ut fra innholdet i forespørselen. Uten teiger til vanlig.</summary>
    public Func<string, HttpResponseMessage> Wfs { get; set; } = IngenTeiger;

    /// <summary>XML-innholdet i hvert WFS-kall.</summary>
    public ConcurrentQueue<string> WfsKall { get; } = new();

    /// <summary>DiBKs svar på hvert oppslag etter planforslag. Uten planer til vanlig.</summary>
    public Func<Uri, HttpResponseMessage> Plan { get; set; } = IngenPlaner;

    /// <summary>Oppslagene DiBK aldri svarer på.</summary>
    public Func<Uri, bool> PlanHenger { get; set; } = _ => false;

    /// <summary>User-Agent i hvert kall til DiBK.</summary>
    public ConcurrentQueue<string> PlanAvsendere { get; } = new();

    public void Nullstill()
    {
        Plan = IngenPlaner;
        PlanHenger = _ => false;
        PlanAvsendere.Clear();
        AdresserSvikter = false;
        Wfs = IngenTeiger;
        WfsKall.Clear();
        Kall.Clear();
    }

    public static HttpResponseMessage Xml(string xml, HttpStatusCode status = HttpStatusCode.OK) =>
        new(status) { Content = new StringContent(xml, Encoding.UTF8, "application/xml") };

    private static HttpResponseMessage IngenTeiger(string forespørsel) =>
        Xml("""<wfs:FeatureCollection xmlns:wfs="http://www.opengis.net/wfs/2.0"/>""");

    public static HttpResponseMessage Json(string json) => Svar(json);

    private static HttpResponseMessage IngenPlaner(Uri url) =>
        Svar("""{"type":"FeatureCollection","features":[],"crs":null}""");

    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
    {
        var url = request.RequestUri!;
        lock (Kall) Kall.Add(url);
        if (url.Host == "wfs.geonorge.no")
        {
            var forespørsel = await request.Content!.ReadAsStringAsync(ct);
            WfsKall.Enqueue(forespørsel);
            return Wfs(forespørsel);
        }

        if (url.Host == "nap.ft.dibk.no")
        {
            PlanAvsendere.Enqueue(request.Headers.UserAgent.ToString());
            if (PlanHenger(url)) await Task.Delay(Timeout.Infinite, ct);
            return Plan(url);
        }

        var spørring = HttpUtility.ParseQueryString(url.Query);
        var matrikkel = $"{spørring["kommunenummer"]}-{spørring["gardsnummer"]}-{spørring["bruksnummer"]}";

        if (url.AbsolutePath.EndsWith("fylkerkommuner")) return Svar(Fil("kommuner"));
        if (url.AbsolutePath.EndsWith("punkt/omrader"))
            return Svar(Fil($"punkt-{spørring["ost"]}-{spørring["nord"]}")
                        ?? """{"features":[],"type":"FeatureCollection"}""");
        if (url.AbsolutePath.EndsWith("geokoding"))
            return Svar(Fil($"teig-{matrikkel}") ?? """{"features":[],"type":"FeatureCollection"}""");

        if (AdresserSvikter) return new HttpResponseMessage(HttpStatusCode.ServiceUnavailable);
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

    private static HttpResponseMessage Svar(string? json) =>
        new(HttpStatusCode.OK) { Content = new StringContent(json!, Encoding.UTF8, "application/json") };
}
