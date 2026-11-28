using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace Byggesok.Tests;

public class TiltaksdelTests(TestApp app) : IClassFixture<TestApp>
{
    // Flere desimaler enn kartet noen gang gir, så avrunding ville synes
    private const string Punkt = """{"type":"punkt","koordinater":[291074.42123456785,6704324.160987654]}""";
    private const string Linje =
        """{"type":"linje","koordinater":[[291074.42123456785,6704324.160987654],[291067.2900000001,6704319.66],[291061.8,6704330.270000003]]}""";
    private const string Flate =
        """{"type":"flate","koordinater":[[[291074.42123456785,6704324.160987654],[291067.29,6704319.66],[291061.8,6704330.27],[291074.42123456785,6704324.160987654]]]}""";

    [Theory]
    [InlineData(Punkt)]
    [InlineData(Linje)]
    [InlineData(Flate)]
    public async Task Tegningen_åpnes_igjen_med_identiske_koordinater(string geometri)
    {
        var url = await NyttProsjekt(app.CreateClient());
        var svar = await Lagre(app.CreateClient(), url, geometri);
        Assert.Equal(HttpStatusCode.Created, svar.StatusCode);

        await using var etterOmstart = new TestApp();
        var lest = await etterOmstart.CreateClient().GetFromJsonAsync<JsonElement>(url);

        var del = Assert.Single(lest.EnumerateArray());
        var sendt = JsonDocument.Parse(geometri).RootElement;
        var mottatt = del.GetProperty("geometri");
        Assert.Equal(sendt.GetProperty("type").GetString(), mottatt.GetProperty("type").GetString());
        Assert.Equal(Tall(sendt.GetProperty("koordinater")), Tall(mottatt.GetProperty("koordinater")));
        Assert.Equal("Mur 1", del.GetProperty("navn").GetString());
        Assert.Equal("mur", del.GetProperty("tiltakstype").GetString());
    }

    [Theory]
    // Sløyfe
    [InlineData("""{"type":"flate","koordinater":[[[0,0],[10,10],[10,0],[0,10],[0,0]]]}""")]
    // Hull
    [InlineData("""{"type":"flate","koordinater":[[[0,0],[10,0],[10,10],[0,0]],[[6,2],[8,2],[8,4],[6,2]]]}""")]
    // Ikke lukket
    [InlineData("""{"type":"flate","koordinater":[[[0,0],[10,0],[10,10],[0,10]]]}""")]
    [InlineData("""{"type":"flate","koordinater":[[]]}""")]
    [InlineData("""{"type":"linje","koordinater":[[0,0]]}""")]
    [InlineData("""{"type":"linje","koordinater":[[0,0],[0,0]]}""")]
    [InlineData("""{"type":"punkt","koordinater":[0]}""")]
    [InlineData("""{"type":"punkt","koordinater":"her"}""")]
    [InlineData("""{"type":"sirkel","koordinater":[0,0]}""")]
    public async Task Ugyldig_geometri_avvises(string geometri)
    {
        var klient = app.CreateClient();
        var url = await NyttProsjekt(klient);

        var svar = await Lagre(klient, url, geometri);

        Assert.Equal(HttpStatusCode.BadRequest, svar.StatusCode);
        Assert.Empty((await klient.GetFromJsonAsync<JsonElement>(url)).EnumerateArray());
    }

    [Theory]
    [InlineData("", "mur")]
    [InlineData("Mur 1", "naust")]
    [InlineData("Mur 1", "")]
    public async Task Navn_og_en_kjent_tiltakstype_kreves(string navn, string tiltakstype)
    {
        var klient = app.CreateClient();
        var url = await NyttProsjekt(klient);

        var svar = await Lagre(klient, url, Punkt, navn, tiltakstype);

        Assert.Equal(HttpStatusCode.BadRequest, svar.StatusCode);
    }

    [Fact]
    public async Task Navn_og_beskrivelse_kan_endres_og_geometrien_står()
    {
        var klient = app.CreateClient();
        var url = await NyttProsjekt(klient);
        var id = await Id(await Lagre(klient, url, Linje));

        var svar = await klient.PutAsJsonAsync($"{url}/{id}", new { navn = " Nordmuren ", beskrivelse = "Granitt" });
        Assert.Equal(HttpStatusCode.OK, svar.StatusCode);

        var del = (await klient.GetFromJsonAsync<JsonElement>(url))[0];
        Assert.Equal("Nordmuren", del.GetProperty("navn").GetString());
        Assert.Equal("Granitt", del.GetProperty("beskrivelse").GetString());
        Assert.Equal("linje", del.GetProperty("geometri").GetProperty("type").GetString());
    }

    [Fact]
    public async Task Geometrien_kan_endres_men_ikke_til_en_ugyldig()
    {
        var klient = app.CreateClient();
        var url = await NyttProsjekt(klient);
        var id = await Id(await Lagre(klient, url, Linje));
        Task<HttpResponseMessage> Endre(string geometri) => klient.PutAsJsonAsync(
            $"{url}/{id}", new { navn = "Mur 1", geometri = JsonDocument.Parse(geometri).RootElement });

        Assert.Equal(HttpStatusCode.OK, (await Endre(Flate)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await Endre("""{"type":"linje","koordinater":[[0,0]]}""")).StatusCode);

        var del = (await klient.GetFromJsonAsync<JsonElement>(url))[0];
        var lagret = del.GetProperty("geometri");
        Assert.Equal("flate", lagret.GetProperty("type").GetString());
        Assert.Equal(
            Tall(JsonDocument.Parse(Flate).RootElement.GetProperty("koordinater")),
            Tall(lagret.GetProperty("koordinater")));
    }

    [Theory]
    [InlineData("mur")]
    [InlineData("garasje")]
    [InlineData("tilbygg")]
    [InlineData("pergola")]
    [InlineData("balkong")]
    public async Task Tiltakstypen_kan_velges_og_byttes(string tiltakstype)
    {
        var klient = app.CreateClient();
        var url = await NyttProsjekt(klient);
        var svar = await Lagre(klient, url, Linje, tiltakstype: tiltakstype);
        Assert.Equal(HttpStatusCode.Created, svar.StatusCode);
        var id = await Id(svar);
        async Task<string?> Lagret() => (await klient.GetFromJsonAsync<JsonElement>(url))[0].GetProperty("tiltakstype").GetString();
        Task<HttpResponseMessage> Endre(object skjema) => klient.PutAsJsonAsync($"{url}/{id}", skjema);

        Assert.Equal(HttpStatusCode.OK, (await Endre(new { navn = "Mur 1", tiltakstype = "garasje" })).StatusCode);
        Assert.Equal("garasje", await Lagret());

        // Utelates typen, står den
        await Endre(new { navn = "Mur 1" });
        Assert.Equal(HttpStatusCode.BadRequest, (await Endre(new { navn = "Mur 1", tiltakstype = "naust" })).StatusCode);
        Assert.Equal("garasje", await Lagret());
    }

    [Theory]
    [InlineData(Punkt, null, null)]
    [InlineData(Linje, 12.0, null)]
    [InlineData(Flate, null, 4.0)]
    public async Task Bare_målene_som_gjelder_geometritypen_lagres(string geometri, double? lengde, double? grunnflate)
    {
        var klient = app.CreateClient();
        var url = await NyttProsjekt(klient);
        var id = await Id(await Lagre(klient, url, geometri));

        await klient.PutAsJsonAsync(
            $"{url}/{id}", new { navn = "Mur 1", oppgittLengde = 12, oppgittGrunnflate = 4, oppgittHøyde = 2 });

        var del = (await klient.GetFromJsonAsync<JsonElement>(url))[0];
        double? Verdi(string felt) =>
            del.GetProperty(felt).ValueKind == JsonValueKind.Null ? null : del.GetProperty(felt).GetDouble();
        Assert.Equal(lengde, Verdi("oppgittLengde"));
        Assert.Equal(grunnflate, Verdi("oppgittGrunnflate"));
        Assert.Equal(2.0, Verdi("oppgittHøyde"));
    }

    [Fact]
    public async Task Oppgitte_mål_materiale_og_merknad_lagres_og_kan_tømmes_igjen()
    {
        var klient = app.CreateClient();
        var url = await NyttProsjekt(klient);
        var id = await Id(await Lagre(klient, url, Linje));
        var oppgitt = new
        {
            navn = "Mur 1",
            oppgittLengde = 12.35m,
            oppgittHøyde = 1.5m,
            materiale = " Granitt ",
            merknad = "Sjekk avstand til vei",
        };

        Assert.Equal(HttpStatusCode.OK, (await klient.PutAsJsonAsync($"{url}/{id}", oppgitt)).StatusCode);

        await using var etterOmstart = new TestApp();
        var del = (await etterOmstart.CreateClient().GetFromJsonAsync<JsonElement>(url))[0];
        Assert.Equal(12.35m, del.GetProperty("oppgittLengde").GetDecimal());
        Assert.Equal(1.5m, del.GetProperty("oppgittHøyde").GetDecimal());
        Assert.Equal("Granitt", del.GetProperty("materiale").GetString());
        Assert.Equal("Sjekk avstand til vei", del.GetProperty("merknad").GetString());

        await klient.PutAsJsonAsync($"{url}/{id}", new { navn = "Mur 1", materiale = "  " });

        var tømt = (await klient.GetFromJsonAsync<JsonElement>(url))[0];
        Assert.Equal(JsonValueKind.Null, tømt.GetProperty("oppgittLengde").ValueKind);
        Assert.Equal(JsonValueKind.Null, tømt.GetProperty("materiale").ValueKind);
    }

    [Theory]
    [InlineData("oppgittLengde", "0")]
    [InlineData("oppgittHøyde", "-1")]
    [InlineData("oppgittGrunnflate", "1.005")]
    [InlineData("oppgittLengde", "1000000000")]
    public async Task Oppgitte_tall_må_være_større_enn_null_med_maks_to_desimaler(string felt, string verdi)
    {
        var klient = app.CreateClient();
        var url = await NyttProsjekt(klient);
        var id = await Id(await Lagre(klient, url, Linje));
        var innhold = new StringContent(
            $$"""{"navn":"Mur 1","{{felt}}":{{verdi}}}""", System.Text.Encoding.UTF8, "application/json");

        var svar = await klient.PutAsync($"{url}/{id}", innhold);

        Assert.Equal(HttpStatusCode.BadRequest, svar.StatusCode);
    }

    [Fact]
    public async Task En_slettet_tiltaksdel_kan_gjenopprettes_på_samme_plass()
    {
        var klient = app.CreateClient();
        var url = await NyttProsjekt(klient);
        var første = await (await Lagre(klient, url, Linje)).Content.ReadFromJsonAsync<JsonElement>();
        await Lagre(klient, url, Punkt, "Mur 2");
        var id = første.GetProperty("id").GetString();
        await klient.DeleteAsync($"{url}/{id}");
        object gjenopprettet = new
        {
            id,
            opprettet = første.GetProperty("opprettet").GetString(),
            navn = "Mur 1",
            tiltakstype = "mur",
            geometri = JsonDocument.Parse(Linje).RootElement,
            oppgittHøyde = 1.2m,
            merknad = "Husk nabo",
        };

        Assert.Equal(HttpStatusCode.Created, (await klient.PostAsJsonAsync(url, gjenopprettet)).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await klient.PostAsJsonAsync(url, gjenopprettet)).StatusCode);

        var liste = await klient.GetFromJsonAsync<JsonElement>(url);
        Assert.Equal(["Mur 1", "Mur 2"], liste.EnumerateArray().Select(d => d.GetProperty("navn").GetString()));
        Assert.Equal(id, liste[0].GetProperty("id").GetString());
        Assert.Equal(1.2m, liste[0].GetProperty("oppgittHøyde").GetDecimal());
        Assert.Equal("Husk nabo", liste[0].GetProperty("merknad").GetString());
    }

    [Fact]
    public async Task En_tiltaksdel_kan_slettes_men_bare_gjennom_sitt_eget_prosjekt()
    {
        var klient = app.CreateClient();
        var url = await NyttProsjekt(klient);
        var annet = await NyttProsjekt(klient);
        var id = await Id(await Lagre(klient, url, Punkt));

        Assert.Equal(HttpStatusCode.NotFound, (await klient.DeleteAsync($"{annet}/{id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await klient.DeleteAsync($"{url}/{id}")).StatusCode);
        Assert.Empty((await klient.GetFromJsonAsync<JsonElement>(url)).EnumerateArray());
    }

    [Fact]
    public async Task Et_prosjekt_med_tiltaksdeler_kan_slettes()
    {
        var klient = app.CreateClient();
        var url = await NyttProsjekt(klient);
        await Lagre(klient, url, Punkt);

        var svar = await klient.DeleteAsync(url.Replace("/tiltaksdeler", ""));

        Assert.Equal(HttpStatusCode.NoContent, svar.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await klient.GetAsync(url)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await Lagre(klient, url, Punkt)).StatusCode);
    }

    // Teigen til 8/900, og 8/899 øst for den
    private const string Innenfor = """{"type":"linje","koordinater":[[291062,6704335],[291060,6704340]]}""";
    private const string InnOgUt = """{"type":"linje","koordinater":[[291062,6704337],[291100,6704337]]}""";

    [Fact]
    public async Task En_tiltaksdel_som_går_utenfor_teigkopiene_merkes()
    {
        var klient = app.CreateClient();
        var url = await NyttProsjekt(klient);
        await LeggTilEiendom(klient, url, bnr: 900);
        await Lagre(klient, url, Innenfor);
        await Lagre(klient, url, InnOgUt, "Mur 2");

        Assert.Equal([false, true], await Utenfor(klient, url));
    }

    [Fact]
    public async Task Naboteiger_i_prosjektet_regnes_under_ett()
    {
        var klient = app.CreateClient();
        var url = await NyttProsjekt(klient);
        await LeggTilEiendom(klient, url, bnr: 900);
        // Går fra 8/900 og inn på 8/899
        await Lagre(klient, url, """{"type":"linje","koordinater":[[291062,6704337],[291070,6704345]]}""");
        Assert.Equal([true], await Utenfor(klient, url));

        await LeggTilEiendom(klient, url, bnr: 899);

        Assert.Equal([false], await Utenfor(klient, url));
    }

    [Theory]
    // Et hjørne på teiggrensen, og midt på en grenselinje
    [InlineData("""{"type":"punkt","koordinater":[291074.42,6704324.16]}""", false)]
    [InlineData("""{"type":"linje","koordinater":[[291074.42,6704324.16],[291068.46,6704335.71]]}""", false)]
    // En desimeter utenfor hjørnet
    [InlineData("""{"type":"punkt","koordinater":[291074.52,6704324.16]}""", true)]
    [InlineData("""{"type":"flate","koordinater":[[[291062,6704335],[291063,6704335],[291063,6704336],[291062,6704335]]]}""", false)]
    [InlineData("""{"type":"flate","koordinater":[[[291000,6704300],[291100,6704300],[291100,6704400],[291000,6704300]]]}""", true)]
    public async Task Grensen_regnes_med_til_eiendommen_uten_sikkerhetsavstand(string geometri, bool utenfor)
    {
        var klient = app.CreateClient();
        var url = await NyttProsjekt(klient);
        await LeggTilEiendom(klient, url, bnr: 900);

        // Svaret på lagringen sier det samme som listen
        var svar = await (await Lagre(klient, url, geometri)).Content.ReadFromJsonAsync<JsonElement>();

        Assert.Equal(utenfor, svar.GetProperty("utenforEiendommene").GetBoolean());
        Assert.Equal([utenfor], await Utenfor(klient, url));
    }

    [Fact]
    public async Task Uten_eiendommer_merkes_ingenting()
    {
        var klient = app.CreateClient();
        var url = await NyttProsjekt(klient);
        await Lagre(klient, url, InnOgUt);
        Assert.Equal([false], await Utenfor(klient, url));

        await LeggTilEiendom(klient, url, bnr: 900);
        Assert.Equal([true], await Utenfor(klient, url));
        var eiendommer = url.Replace("/tiltaksdeler", "/eiendommer");
        var id = await klient.GetFromJsonAsync<JsonElement>(eiendommer);
        await klient.DeleteAsync($"{eiendommer}/{id[0].GetProperty("id").GetString()}");

        Assert.Equal([false], await Utenfor(klient, url));
    }

    private static async Task LeggTilEiendom(HttpClient klient, string url, int bnr) =>
        (await klient.PostAsJsonAsync(
            url.Replace("/tiltaksdeler", "/eiendommer"), new { kommunenummer = "4627", gnr = 8, bnr, festenr = 0 }))
        .EnsureSuccessStatusCode();

    private static async Task<List<bool>> Utenfor(HttpClient klient, string url) =>
        (await klient.GetFromJsonAsync<JsonElement>(url))
        .EnumerateArray().Select(d => d.GetProperty("utenforEiendommene").GetBoolean()).ToList();

    private static async Task<string> NyttProsjekt(HttpClient klient)
    {
        var svar = await klient.PostAsJsonAsync("/api/prosjekter", new { navn = "Mur" });
        return $"/api/prosjekter/{await Id(svar)}/tiltaksdeler";
    }

    private static async Task<string> Id(HttpResponseMessage svar) =>
        (await svar.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetString()!;

    private static Task<HttpResponseMessage> Lagre(
        HttpClient klient, string url, string geometri, string navn = "Mur 1", string tiltakstype = "mur") =>
        klient.PostAsJsonAsync(url, new { navn, tiltakstype, geometri = JsonDocument.Parse(geometri).RootElement });

    private static List<double> Tall(JsonElement verdi) =>
        verdi.ValueKind == JsonValueKind.Number
            ? [verdi.GetDouble()]
            : verdi.EnumerateArray().SelectMany(Tall).ToList();
}
