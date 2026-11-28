using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Xml.Linq;

namespace Byggesok.Tests;

public class SuggestionTests : IClassFixture<TestApp>
{
    // Går over seks teiger i det lagrede svaret, blant dem 8/900
    private const string Kabel = """{"type":"linje","koordinater":[[291040,6704320],[291100,6704360]]}""";

    private readonly TestApp app;
    private readonly HttpClient klient;

    public SuggestionTests(TestApp app)
    {
        this.app = app;
        app.Kartverket.Nullstill();
        klient = app.CreateClient();
    }

    [Fact]
    public async Task En_kabel_over_flere_eiendommer_foreslår_alle_med_adresse_og_tiltaksdel()
    {
        var prosjekt = await NyttProsjekt();
        var kabel = await Tegn(prosjekt, Kabel);
        app.Kartverket.Wfs = _ => Wfs("wfs-line");

        var svar = await Forslag(prosjekt);

        Assert.False(svar.GetProperty("ufullstendig").GetBoolean());
        Assert.Equal(["8/6", "8/890", "8/899", "8/900", "8/901", "8/909"], Nummer(svar));
        var rad = Rad(svar, "8/900");
        Assert.Equal("4627", rad.GetProperty("kommunenummer").GetString());
        Assert.Equal(0, rad.GetProperty("festenr").GetInt32());
        Assert.Equal(["Kleppevegen 100"], Tekster(rad.GetProperty("adresser")));
        Assert.Equal([kabel], Tekster(rad.GetProperty("tiltaksdeler")));
        Assert.Empty(Tekster(Rad(svar, "8/899").GetProperty("adresser")));
    }

    [Fact]
    public async Task En_eiendom_i_prosjektet_foreslås_ikke_og_et_forslag_kan_legges_til()
    {
        var prosjekt = await NyttProsjekt();
        await Tegn(prosjekt, Kabel);
        app.Kartverket.Wfs = _ => Wfs("wfs-line");

        await LeggTil(prosjekt, "forslag");

        Assert.Equal(["8/6", "8/890", "8/899", "8/901", "8/909"], Nummer(await Forslag(prosjekt)));
    }

    [Fact]
    public async Task En_delt_teig_foreslår_alle_eiendommene_på_den()
    {
        var prosjekt = await NyttProsjekt();
        await Tegn(prosjekt, """{"type":"punkt","koordinater":[290416.12,6704308.2]}""");
        app.Kartverket.Wfs = _ => Wfs("wfs-shared-teig");

        Assert.Equal(["9/10", "9/11"], Nummer(await Forslag(prosjekt)));
    }

    [Fact]
    public async Task Tjenestens_feilmelding_gis_videre_som_at_kilden_svikter()
    {
        var prosjekt = await NyttProsjekt();
        await Tegn(prosjekt, Midt);
        app.Kartverket.Wfs = _ => Wfs("wfs-error", HttpStatusCode.Forbidden);

        var svar = await klient.GetAsync($"{prosjekt}/forslag");

        Assert.Equal(HttpStatusCode.BadGateway, svar.StatusCode);
    }

    [Theory]
    [InlineData("[5,5]", true)]
    // Rører kanten
    [InlineData("[10,5]", true)]
    [InlineData("[10.005,5]", true)]
    // Ingen sikkerhetsavstand
    [InlineData("[10.05,5]", false)]
    public async Task Bare_teiger_tiltaksdelen_overlapper_eller_rører_teller(string punkt, bool berørt)
    {
        var prosjekt = await NyttProsjekt();
        await Tegn(prosjekt, $$"""{"type":"punkt","koordinater":{{punkt}}}""");
        app.Kartverket.Wfs = _ => Teiger(Teig(Enhet(8, 1)));

        Assert.Equal(berørt ? ["8/1"] : [], Nummer(await Forslag(prosjekt)));
    }

    [Fact]
    public async Task Alle_matrikkelenheter_på_en_teig_regnes_med_og_areal_uten_matrikkelnummer_utelates()
    {
        var prosjekt = await NyttProsjekt();
        var mur = await Tegn(prosjekt, Midt);
        var gjerde = await Tegn(prosjekt, Midt, "Mur 2");
        app.Kartverket.Wfs = _ => Teiger(
            Teig(Enhet(10, 2), Enhet(9, 11), Enhet(9, 11, festenr: 1), Enhet(0, 0), Enhet(0, 1)),
            // Samme eiendom på en teig til, og en seksjon av den
            Teig(Enhet(9, 11), Enhet(9, 11, seksjonsnummer: 2)));

        var svar = await Forslag(prosjekt);

        Assert.Equal(["9/11", "9/11", "10/2"], Nummer(svar));
        Assert.Equal([0, 1, 0], svar.GetProperty("forslag").EnumerateArray()
            .Select(f => f.GetProperty("festenr").GetInt32()));
        Assert.Equal([mur, gjerde], Tekster(svar.GetProperty("forslag")[0].GetProperty("tiltaksdeler")));
    }

    [Fact]
    public async Task Tjenesten_spørres_om_hver_tiltaksdel_i_EPSG_25832()
    {
        var prosjekt = await NyttProsjekt();
        await Tegn(prosjekt, Kabel);
        await Tegn(prosjekt, Midt, "Mur 2");

        await Forslag(prosjekt);

        Assert.Equal(2, app.Kartverket.WfsKall.Count);
        foreach (var kall in app.Kartverket.WfsKall)
        {
            var forespørsel = XDocument.Parse(kall).Root!;
            // Uten srsName begge steder svarer tjenesten feil uten å si fra
            Assert.Equal(2, forespørsel.Descendants()
                .Count(e => (string?)e.Attribute("srsName") == "urn:ogc:def:crs:EPSG::25832"));
            Assert.Contains(forespørsel.Descendants(), e => e.Name.LocalName == "Intersects");
        }
    }

    [Fact]
    public async Task Uten_tiltaksdeler_er_det_ingenting_å_foreslå()
    {
        var svar = await Forslag(await NyttProsjekt());

        Assert.Empty(Nummer(svar));
        Assert.False(svar.GetProperty("ufullstendig").GetBoolean());
        Assert.Empty(app.Kartverket.WfsKall);
    }

    [Theory]
    [InlineData(HttpStatusCode.Forbidden, "<ows:ExceptionReport xmlns:ows='http://www.opengis.net/ows/1.1'/>")]
    [InlineData(HttpStatusCode.OK, "<ows:ExceptionReport xmlns:ows='http://www.opengis.net/ows/1.1'/>")]
    [InlineData(HttpStatusCode.OK, "<wfs:FeatureCollection xmlns:wfs='http://www.opengis.net/wfs/2.0'><wfs:mem")]
    public async Task Svikter_kilden_sies_det_fra(HttpStatusCode status, string innhold)
    {
        var prosjekt = await NyttProsjekt();
        await Tegn(prosjekt, Midt);
        app.Kartverket.Wfs = _ => FakeKartverket.Xml(innhold, status);

        var svar = await klient.GetAsync($"{prosjekt}/forslag");

        Assert.Equal(HttpStatusCode.BadGateway, svar.StatusCode);
    }

    [Theory]
    // Teig uten område
    [InlineData("<app:Teig/>")]
    // Oddetall koordinater
    [InlineData("<app:Teig><app:område><gml:Polygon><gml:exterior><gml:LinearRing><gml:posList>0 0 10 0 10 10 0</gml:posList></gml:LinearRing></gml:exterior></gml:Polygon></app:område></app:Teig>")]
    // Matrikkelenhet uten kommunenummer
    [InlineData("<app:Teig><app:område><gml:Polygon><gml:exterior><gml:LinearRing><gml:posList>0 0 10 0 10 10 0 10 0 0</gml:posList></gml:LinearRing></gml:exterior></gml:Polygon></app:område><app:matrikkelenhet><app:Matrikkelenhet><app:gardsnummer>8</app:gardsnummer><app:bruksnummer>1</app:bruksnummer></app:Matrikkelenhet></app:matrikkelenhet></app:Teig>")]
    public async Task Et_teigsvar_som_mangler_noe_regnes_som_at_kilden_svikter(string teig)
    {
        var prosjekt = await NyttProsjekt();
        await Tegn(prosjekt, Midt);
        app.Kartverket.Wfs = _ => Teiger($"<wfs:member>{teig}</wfs:member>");

        var svar = await klient.GetAsync($"{prosjekt}/forslag");

        Assert.Equal(HttpStatusCode.BadGateway, svar.StatusCode);
    }

    [Fact]
    public async Task Svikter_ett_av_flere_spørsmål_er_svaret_ufullstendig()
    {
        var prosjekt = await NyttProsjekt();
        await Tegn(prosjekt, Midt);
        await Tegn(prosjekt, """{"type":"punkt","koordinater":[7,7]}""", "Mur 2");
        // Bufferen rundt det andre punktet har koordinater nær 7
        app.Kartverket.Wfs = forespørsel => forespørsel.Contains("7.02 7")
            ? new HttpResponseMessage(HttpStatusCode.InternalServerError)
            : Teiger(Teig(Enhet(8, 1)));

        var svar = await Forslag(prosjekt);

        Assert.True(svar.GetProperty("ufullstendig").GetBoolean());
        Assert.Equal(["8/1"], Nummer(svar));
    }

    [Fact]
    public async Task Når_grensen_for_antall_teiger_er_nådd_er_svaret_ufullstendig()
    {
        var prosjekt = await NyttProsjekt();
        await Tegn(prosjekt, Midt);
        app.Kartverket.Wfs = forespørsel =>
        {
            var grense = (int)XDocument.Parse(forespørsel).Root!.Attribute("count")!;
            return Teiger(Enumerable.Repeat(Teig(Enhet(8, 1)), grense).ToArray());
        };

        var svar = await Forslag(prosjekt);

        Assert.True(svar.GetProperty("ufullstendig").GetBoolean());
        Assert.Equal(["8/1"], Nummer(svar));
    }

    [Fact]
    public async Task Et_svar_kilden_merker_som_avkortet_er_ufullstendig()
    {
        var prosjekt = await NyttProsjekt();
        await Tegn(prosjekt, Midt);
        app.Kartverket.Wfs = _ => Teiger(
            Teig(Enhet(8, 1)),
            "<wfs:truncatedResponse><ows:ExceptionReport xmlns:ows='http://www.opengis.net/ows/1.1'/></wfs:truncatedResponse>");

        var svar = await Forslag(prosjekt);

        Assert.True(svar.GetProperty("ufullstendig").GetBoolean());
        Assert.Equal(["8/1"], Nummer(svar));
    }

    [Fact]
    public async Task Svikter_adressene_står_forslagene_uten_å_påstå_at_det_ingen_er()
    {
        var prosjekt = await NyttProsjekt();
        await Tegn(prosjekt, Midt);
        app.Kartverket.Wfs = _ => Teiger(Teig(Enhet(8, 1)));
        app.Kartverket.AdresserSvikter = true;

        var svar = await Forslag(prosjekt);

        Assert.Equal(["8/1"], Nummer(svar));
        Assert.Equal(JsonValueKind.Null, svar.GetProperty("forslag")[0].GetProperty("adresser").ValueKind);
    }

    private const string Midt = """{"type":"punkt","koordinater":[5,5]}""";

    private static string Enhet(int gnr, int bnr, int? festenr = null, int? seksjonsnummer = null) =>
        "<app:matrikkelenhet><app:Matrikkelenhet><app:kommunenummer>4627</app:kommunenummer>" +
        $"<app:gardsnummer>{gnr}</app:gardsnummer><app:bruksnummer>{bnr}</app:bruksnummer>" +
        (festenr is null ? "" : $"<app:festenummer>{festenr}</app:festenummer>") +
        (seksjonsnummer is null ? "" : $"<app:seksjonsnummer>{seksjonsnummer}</app:seksjonsnummer>") +
        "</app:Matrikkelenhet></app:matrikkelenhet>";

    /// <summary>En teig på 10 x 10 meter fra origo.</summary>
    private static string Teig(params string[] enheter) =>
        "<wfs:member><app:Teig><app:område><gml:Polygon><gml:exterior><gml:LinearRing>" +
        "<gml:posList>0 0 10 0 10 10 0 10 0 0</gml:posList>" +
        $"</gml:LinearRing></gml:exterior></gml:Polygon></app:område>{string.Concat(enheter)}</app:Teig></wfs:member>";

    private static HttpResponseMessage Teiger(params string[] innhold) => FakeKartverket.Xml(
        "<wfs:FeatureCollection xmlns:wfs='http://www.opengis.net/wfs/2.0' xmlns:gml='http://www.opengis.net/gml/3.2' " +
        "xmlns:app='http://skjema.geonorge.no/SOSI/produktspesifikasjon/Matrikkelen-Eiendomskart-Teig/20211101'>" +
        $"{string.Concat(innhold)}</wfs:FeatureCollection>");

    private async Task<string> NyttProsjekt()
    {
        var svar = await klient.PostAsJsonAsync("/api/prosjekter", new { navn = "Kabel" });
        return $"/api/prosjekter/{await Id(svar)}";
    }

    private async Task<string> Tegn(string prosjekt, string geometri, string navn = "Mur 1")
    {
        var svar = await klient.PostAsJsonAsync($"{prosjekt}/tiltaksdeler",
            new { navn, tiltakstype = "mur", geometri = JsonDocument.Parse(geometri).RootElement });
        Assert.Equal(HttpStatusCode.Created, svar.StatusCode);
        return await Id(svar);
    }

    /// <summary>Legger til 4627-8/900.</summary>
    private async Task LeggTil(string prosjekt, string kilde)
    {
        var svar = await klient.PostAsJsonAsync($"{prosjekt}/eiendommer",
            new { kommunenummer = "4627", gnr = 8, bnr = 900, kilde });
        Assert.Equal(HttpStatusCode.Created, svar.StatusCode);
    }

    private static async Task<string> Id(HttpResponseMessage svar) =>
        (await svar.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetString()!;

    private Task<JsonElement> Forslag(string prosjekt) => klient.GetFromJsonAsync<JsonElement>($"{prosjekt}/forslag");

    private static HttpResponseMessage Wfs(string fil, HttpStatusCode status = HttpStatusCode.OK) => FakeKartverket.Xml(
        File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "Fixtures", fil + ".xml")), status);

    private static List<string> Nummer(JsonElement svar) => svar.GetProperty("forslag").EnumerateArray()
        .Select(f => $"{f.GetProperty("gnr").GetInt32()}/{f.GetProperty("bnr").GetInt32()}").ToList();

    private static JsonElement Rad(JsonElement svar, string nummer) =>
        svar.GetProperty("forslag")[Nummer(svar).IndexOf(nummer)];

    private static List<string> Tekster(JsonElement liste) => liste.EnumerateArray().Select(t => t.GetString()!).ToList();
}
