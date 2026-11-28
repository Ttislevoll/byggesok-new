using System.Globalization;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Web;
using Microsoft.AspNetCore.Hosting;

namespace Byggesok.Tests;

public class PlanProposalTests : IClassFixture<TestApp>
{
    // Går inn i begge planområdene i det lagrede svaret fra Lønvarden
    private const string Lønvarden = """{"type":"linje","koordinater":[[290480,6703270],[290487,6703290]]}""";

    private readonly TestApp app;
    private readonly HttpClient klient;

    public PlanProposalTests(TestApp app)
    {
        this.app = app;
        app.Kartverket.Nullstill();
        klient = app.CreateClient();
    }

    [Fact]
    public async Task Planforslagene_ved_en_tiltaksdel_vises_med_navn_plan_ID_slag_og_status()
    {
        var prosjekt = await NyttProsjekt();
        await Tegn(prosjekt, Lønvarden);
        app.Kartverket.Plan = url => Reguleringsplan(url) ? Fil("plan-proposal-lonvarden.json") : Planer();

        var svar = await Planforslag(prosjekt);

        Assert.False(svar.GetProperty("ufullstendig").GetBoolean());
        Assert.Equal(
            [
                "4627|499|Lønvarden Sør, gbnr 10/584,708 m.fl.|reguleringsplan|Planforslag",
                "4627|525|Lio, Lønvarden - gbnr 8/35 m.fl.|reguleringsplan|Planforslag",
            ],
            Rader(svar));
    }

    [Fact]
    public async Task Kommuneplanforslag_vises_med_planstatus_fra_kodelisten()
    {
        var prosjekt = await NyttProsjekt();
        await Tegn(prosjekt, """{"type":"punkt","koordinater":[284762,6716270]}""");
        app.Kartverket.Plan = url => Reguleringsplan(url) ? Planer() : Fil("plan-proposal-municipal.json");

        Assert.Equal(
            [
                "4627|9002|Kommuneplanens arealdel 2024-2036|kommuneplan|Planforslag",
                "4627|9101|Kommunedelplan for sambandet vest|kommuneplan|Planlegging igangsatt",
            ],
            Rader(await Planforslag(prosjekt)));
    }

    [Fact]
    public async Task Flere_planområder_med_samme_plan_ID_og_status_blir_én_rad()
    {
        var prosjekt = await NyttProsjekt();
        await Tegn(prosjekt, """{"type":"punkt","koordinater":[290417,6702753]}""");
        app.Kartverket.Plan = url => Reguleringsplan(url) ? Fil("plan-proposal-strusshamn.json") : Planer();

        Assert.Equal(
            ["4627|538|Strusshamn Nærsenter|reguleringsplan|Planlegging igangsatt"],
            Rader(await Planforslag(prosjekt)));
    }

    [Fact]
    public async Task Radene_er_ordnet_etter_slag_og_plan_ID_og_ulik_status_gir_egne_rader()
    {
        var prosjekt = await NyttProsjekt();
        await Tegn(prosjekt, Midt);
        app.Kartverket.Plan = url => Reguleringsplan(url)
            ? Planer(Plan("1000"), Plan("99", status: "6"), Plan("99", status: "2"))
            : Planer(Plan("5"));

        Assert.Equal(
            [
                "4627|99|Plan 99|reguleringsplan|Planforslag",
                "4627|99|Plan 99|reguleringsplan|Vedtatt plan med utsatt rettsvirkning",
                "4627|1000|Plan 1000|reguleringsplan|Planforslag",
                "4627|5|Plan 5|kommuneplan|Planforslag",
            ],
            Rader(await Planforslag(prosjekt)));
    }

    [Theory]
    [InlineData("[5,5]", true)]
    // Rører kanten
    [InlineData("[10,5]", true)]
    // Tjenesten treffer også et stykke utenfor planområdet
    [InlineData("[14,5]", false)]
    public async Task Bare_planområder_geometrien_overlapper_eller_rører_teller(string punkt, bool treff)
    {
        var prosjekt = await NyttProsjekt();
        await Tegn(prosjekt, $$"""{"type":"punkt","koordinater":{{punkt}}}""");
        app.Kartverket.Plan = url => Reguleringsplan(url) ? Planer(Plan("1")) : Planer();

        Assert.Equal(treff ? 1 : 0, Rader(await Planforslag(prosjekt)).Count);
    }

    [Fact]
    public async Task Teigkopiene_til_eiendommene_sjekkes_også()
    {
        var prosjekt = await NyttProsjekt();
        // 4627-8/900 ligger rundt 291062,6704335
        var lagt = await klient.PostAsJsonAsync($"{prosjekt}/eiendommer",
            new { kommunenummer = "4627", gnr = 8, bnr = 900, kilde = "forslag" });
        Assert.Equal(HttpStatusCode.Created, lagt.StatusCode);
        app.Kartverket.Plan = url => Reguleringsplan(url)
            ? Planer(Plan("1", ost: 291055, nord: 6704330), Plan("2", ost: 291200, nord: 6704330))
            : Planer();

        Assert.Equal(["4627|1|Plan 1|reguleringsplan|Planforslag"], Rader(await Planforslag(prosjekt)));
    }

    [Fact]
    public async Task Forslagstjenestene_spørres_med_planområdene_i_EPSG_25832()
    {
        var prosjekt = await NyttProsjekt();
        await Tegn(prosjekt, """{"type":"punkt","koordinater":[290487,6703276]}""");
        app.Kartverket.Kall.Clear();

        await Planforslag(prosjekt);

        var kall = app.Kartverket.Kall.OrderByDescending(url => url.AbsolutePath).ToList();
        Assert.Equal(
            ["/services/wms/reguleringsplanforslag", "/services/wms/kommuneplanforslag"],
            kall.Select(url => url.AbsolutePath));
        Assert.Equal(
            ["planomrade_vn2", "kpomrade,kdpomrade"],
            kall.Select(url => HttpUtility.ParseQueryString(url.Query)["QUERY_LAYERS"]));
        foreach (var spørring in kall.Select(url => HttpUtility.ParseQueryString(url.Query)))
        {
            Assert.Equal("GetFeatureInfo", spørring["REQUEST"]);
            Assert.Equal("EPSG:25832", spørring["CRS"]);
            Assert.Equal(spørring["QUERY_LAYERS"], spørring["LAYERS"]);
            Assert.Equal("290436.5,6703225.5,290537.5,6703326.5", spørring["BBOX"]);
            // Uten gir tjenesten bare ett planområde
            Assert.Equal("50", spørring["FEATURE_COUNT"]);
        }
        Assert.Equal(["Byggesok", "Byggesok"], app.Kartverket.PlanAvsendere);
    }

    [Fact]
    public async Task Et_prosjekt_uten_eiendommer_og_tiltaksdeler_sjekkes_ikke()
    {
        var svar = await Planforslag(await NyttProsjekt());

        Assert.Empty(Rader(svar));
        Assert.False(svar.GetProperty("ufullstendig").GetBoolean());
        Assert.Empty(app.Kartverket.PlanAvsendere);
    }

    [Fact]
    public async Task Et_ukjent_prosjekt_finnes_ikke()
    {
        var svar = await klient.GetAsync($"/api/prosjekter/{Guid.NewGuid()}/planforslag");

        Assert.Equal(HttpStatusCode.NotFound, svar.StatusCode);
    }

    [Theory]
    // Langt fra begge endene av en lang linje
    [InlineData("""{"type":"linje","koordinater":[[0,0],[400,0]]}""", 195, 0)]
    // Midt inne i en flate, langt fra kantene
    [InlineData("""{"type":"flate","koordinater":[[[0,0],[100,0],[100,100],[0,100],[0,0]]]}""", 45, 45)]
    public async Task Et_lite_planområde_midt_i_en_større_geometri_blir_funnet(string geometri, int ost, int nord)
    {
        var prosjekt = await NyttProsjekt();
        await Tegn(prosjekt, geometri);
        app.Kartverket.Plan = url => Reguleringsplan(url) && Nær(url, ost, nord)
            ? Planer(Plan("1", ost: ost, nord: nord))
            : Planer();

        Assert.Single(Rader(await Planforslag(prosjekt)));
    }

    [Theory]
    [InlineData("""{"type":"linje","koordinater":[[0,0],[100000,0]]}""")]
    [InlineData("""{"type":"flate","koordinater":[[[0,0],[20000,0],[20000,20000],[0,20000],[0,0]]]}""")]
    public async Task En_svært_stor_geometri_gir_et_begrenset_antall_oppslag(string geometri)
    {
        var prosjekt = await NyttProsjekt();
        await Tegn(prosjekt, geometri);

        await Planforslag(prosjekt);

        // Høyst 24 punkter i hver av de to tjenestene
        Assert.InRange(app.Kartverket.PlanAvsendere.Count, 20, 48);
    }

    [Theory]
    // Feilmelding fra tjenesten, med status 200
    [InlineData(HttpStatusCode.OK, "<ServiceExceptionReport xmlns='http://www.opengis.net/ogc'/>")]
    [InlineData(HttpStatusCode.NotFound, "<html/>")]
    [InlineData(HttpStatusCode.OK, "{}")]
    [InlineData(HttpStatusCode.OK, """{"features":[{"properties":{}}]}""")]
    [InlineData(HttpStatusCode.OK, """{"features":[{"properties":{},"geometry":null}]}""")]
    [InlineData(HttpStatusCode.OK, """{"features":[{"properties":{},"geometry":{"type":"Point","coordinates":[0,0]}}]}""")]
    public async Task Svikter_begge_tjenestene_sies_det_fra_uten_å_skylde_på_Kartverket(HttpStatusCode status, string innhold)
    {
        var prosjekt = await NyttProsjekt();
        await Tegn(prosjekt, Midt);
        app.Kartverket.Plan = _ => FakeKartverket.Xml(innhold, status);

        var svar = await klient.GetAsync($"{prosjekt}/planforslag");

        Assert.Equal(HttpStatusCode.BadGateway, svar.StatusCode);
        Assert.Equal("Får ikke svar fra DiBK",
            (await svar.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("title").GetString());
    }

    [Fact]
    public async Task Svikter_den_ene_tjenesten_er_svaret_ufullstendig()
    {
        var prosjekt = await NyttProsjekt();
        await Tegn(prosjekt, Midt);
        app.Kartverket.Plan = url => Reguleringsplan(url) ? Planer(Plan("1")) : Fil("plan-proposal-error.xml");

        var svar = await Planforslag(prosjekt);

        Assert.True(svar.GetProperty("ufullstendig").GetBoolean());
        Assert.Single(Rader(svar));
    }

    [Fact]
    public async Task Når_grensen_for_antall_planområder_er_nådd_er_svaret_ufullstendig()
    {
        var prosjekt = await NyttProsjekt();
        await Tegn(prosjekt, Midt);
        app.Kartverket.Plan = url =>
        {
            var grense = int.Parse(HttpUtility.ParseQueryString(url.Query)["FEATURE_COUNT"]!);
            return Planer(Enumerable.Repeat(Plan("1"), grense).ToArray());
        };

        Assert.True((await Planforslag(prosjekt)).GetProperty("ufullstendig").GetBoolean());
    }

    private const string LangLinje = """{"type":"linje","koordinater":[[0,0],[100000,0]]}""";

    [Fact]
    public async Task Er_kilden_helt_nede_gis_det_opp_uten_å_spørre_om_alle_punktene()
    {
        var prosjekt = await NyttProsjekt();
        await Tegn(prosjekt, LangLinje);
        app.Kartverket.Plan = _ => FakeKartverket.Xml("<html/>", HttpStatusCode.ServiceUnavailable);

        var svar = await klient.GetAsync($"{prosjekt}/planforslag");

        Assert.Equal(HttpStatusCode.BadGateway, svar.StatusCode);
        // Noen få forsøk i hver tjeneste, ikke alle 48
        Assert.InRange(app.Kartverket.PlanAvsendere.Count, 2, 22);
    }

    [Fact]
    public async Task Svarer_kilden_aldri_sies_det_fra_innen_fristen()
    {
        var prosjekt = await NyttProsjekt();
        await Tegn(prosjekt, LangLinje);
        app.Kartverket.PlanHenger = _ => true;
        using var utålmodig = MedKortFrist();

        var svar = await utålmodig.GetAsync($"{prosjekt}/planforslag").WaitAsync(TimeSpan.FromSeconds(10));

        Assert.Equal(HttpStatusCode.BadGateway, svar.StatusCode);
    }

    [Fact]
    public async Task Henger_den_ene_tjenesten_gis_det_den_andre_fant_som_et_ufullstendig_svar()
    {
        var prosjekt = await NyttProsjekt();
        await Tegn(prosjekt, LangLinje);
        app.Kartverket.Plan = _ => Planer(Plan("1"));
        app.Kartverket.PlanHenger = url => !Reguleringsplan(url);
        using var utålmodig = MedKortFrist();

        var svar = await utålmodig.GetFromJsonAsync<JsonElement>($"{prosjekt}/planforslag")
            .WaitAsync(TimeSpan.FromSeconds(10));

        Assert.True(svar.GetProperty("ufullstendig").GetBoolean());
        Assert.Equal(["4627|1|Plan 1|reguleringsplan|Planforslag"], Rader(svar));
    }

    private HttpClient MedKortFrist() =>
        app.WithWebHostBuilder(b => b.UseSetting("PlanProposals:Deadline", "00:00:01")).CreateClient();

    /// <summary>Er punktet det spørres om høyst 20 m fra planområdet på 10 x 10 meter?</summary>
    private static bool Nær(Uri url, int ost, int nord)
    {
        var ramme = HttpUtility.ParseQueryString(url.Query)["BBOX"]!.Split(',')
            .Select(t => double.Parse(t, CultureInfo.InvariantCulture)).ToArray();
        var (x, y) = ((ramme[0] + ramme[2]) / 2, (ramme[1] + ramme[3]) / 2);
        var (dx, dy) = (Math.Max(0, Math.Abs(x - ost - 5) - 5), Math.Max(0, Math.Abs(y - nord - 5) - 5));
        return Math.Sqrt(dx * dx + dy * dy) <= 20;
    }

    private const string Midt = """{"type":"punkt","koordinater":[5,5]}""";

    /// <summary>Et planområde på 10 x 10 meter fra (ost, nord).</summary>
    private static string Plan(string planId, string status = "2", int ost = 0, int nord = 0)
    {
        var ring = new[] { (ost, nord), (ost + 10, nord), (ost + 10, nord + 10), (ost, nord + 10), (ost, nord) };
        return JsonSerializer.Serialize(new
        {
            type = "Feature",
            geometry = new { type = "Polygon", coordinates = new[] { ring.Select(p => new[] { p.Item1, p.Item2 }) } },
            properties = new Dictionary<string, string>
            {
                ["arealplanId.kommunenummer"] = "4627",
                ["arealplanId.planidentifikasjon"] = planId,
                ["plannavn"] = $"Plan {planId}",
                ["planstatus"] = status,
            },
        });
    }

    private static bool Reguleringsplan(Uri url) => url.AbsolutePath.EndsWith("/reguleringsplanforslag");

    private static HttpResponseMessage Fil(string navn)
    {
        var innhold = File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "Fixtures", navn));
        return navn.EndsWith(".xml") ? FakeKartverket.Xml(innhold) : FakeKartverket.Json(innhold);
    }

    private static HttpResponseMessage Planer(params string[] features) => FakeKartverket.Json(
        $$"""{"type":"FeatureCollection","features":[{{string.Join(',', features)}}]}""");

    private async Task<string> NyttProsjekt()
    {
        var svar = await klient.PostAsJsonAsync("/api/prosjekter", new { navn = "Plan" });
        return $"/api/prosjekter/{(await svar.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetString()}";
    }

    private async Task Tegn(string prosjekt, string geometri, string navn = "Mur 1")
    {
        var svar = await klient.PostAsJsonAsync($"{prosjekt}/tiltaksdeler",
            new { navn, tiltakstype = "mur", geometri = JsonDocument.Parse(geometri).RootElement });
        Assert.Equal(HttpStatusCode.Created, svar.StatusCode);
    }

    private Task<JsonElement> Planforslag(string prosjekt) =>
        klient.GetFromJsonAsync<JsonElement>($"{prosjekt}/planforslag");

    private static List<string> Rader(JsonElement svar) => svar.GetProperty("planforslag").EnumerateArray()
        .Select(p => string.Join('|',
            new[] { "kommunenummer", "planId", "plannavn", "slag", "status" }.Select(n => p.GetProperty(n).GetString())))
        .ToList();
}
