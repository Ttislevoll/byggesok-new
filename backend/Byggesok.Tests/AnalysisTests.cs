using System.Globalization;
using System.Net.Http.Json;
using System.Text.Json;
using Byggesok.Api.Analysis;
using Byggesok.Api.MapServices;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;

namespace Byggesok.Tests;

public class AnalysisTests(TestApp app) : IClassFixture<TestApp>
{
    // 1,0 m innenfor vestkanten av teigen til 8/900, midt på kanten
    private const string EnMeterFraGrensen = """{"type":"punkt","koordinater":[291060.179,6704335.603]}""";
    // Går inn og ut av teigen
    private const string InnOgUt = """{"type":"linje","koordinater":[[291062,6704337],[291100,6704337]]}""";
    private const string Utenfor = """{"type":"punkt","koordinater":[291200,6704400]}""";

    [Fact]
    public async Task Nabogrensen_måles_fra_tiltaksdelen_til_kanten_av_teigen_med_kilde_og_nøyaktighetsklasse()
    {
        var klient = app.CreateClient();
        var prosjekt = await NyttProsjekt(klient);
        await LeggTilEiendom(klient, prosjekt, bnr: 900);
        await Tegn(klient, prosjekt, EnMeterFraGrensen, "Mur 1");

        var svar = await Analyser(klient, prosjekt);

        var funn = Assert.Single(svar.GetProperty("funn").EnumerateArray());
        Assert.Equal("Mur 1", funn.GetProperty("tiltaksdelNavn").GetString());
        Assert.Equal("nabogrense", funn.GetProperty("sjekk").GetString());
        Assert.Equal("verifisert faktum", funn.GetProperty("merkelapp").GetString());
        Assert.Equal("1,0 m til nabogrensen. Kildens nøyaktighetsklasse: Gult.", funn.GetProperty("tekst").GetString());
        Assert.Equal(1.0, funn.GetProperty("råVerdi").GetDouble(), 2);
        Assert.Equal("Kartverket eiendom/v1", funn.GetProperty("kilde").GetString());
        Assert.True(DateTimeOffset.Parse(funn.GetProperty("hentet").GetString()!, CultureInfo.InvariantCulture)
                    > DateTimeOffset.UtcNow.AddMinutes(-5));
        var sjekk = Assert.Single(svar.GetProperty("sjekker").EnumerateArray());
        Assert.Equal("ok", sjekk.GetProperty("status").GetString());
    }

    [Fact]
    public async Task En_tiltaksdel_som_krysser_kanten_får_ikke_en_avstand()
    {
        var klient = app.CreateClient();
        var prosjekt = await NyttProsjekt(klient);
        await LeggTilEiendom(klient, prosjekt, bnr: 900);
        await Tegn(klient, prosjekt, InnOgUt, "Mur 2");

        var funn = Assert.Single((await Analyser(klient, prosjekt)).GetProperty("funn").EnumerateArray());

        Assert.Equal("Krysser eller ligger på kanten av teigen. Kildens nøyaktighetsklasse: Gult.",
            funn.GetProperty("tekst").GetString());
        Assert.Equal(0.0, funn.GetProperty("råVerdi").GetDouble());
    }

    [Fact]
    public async Task En_tiltaksdel_utenfor_teigkopiene_sies_å_ligge_utenfor()
    {
        var klient = app.CreateClient();
        var prosjekt = await NyttProsjekt(klient);
        await LeggTilEiendom(klient, prosjekt, bnr: 900);
        await Tegn(klient, prosjekt, Utenfor, "Garasje");

        var funn = Assert.Single((await Analyser(klient, prosjekt)).GetProperty("funn").EnumerateArray());

        Assert.Equal("Ligger utenfor teigkopiene i prosjektet. Kildens nøyaktighetsklasse: Gult.", funn.GetProperty("tekst").GetString());
        Assert.Equal(JsonValueKind.Null, funn.GetProperty("råVerdi").ValueKind);
    }

    [Fact]
    public async Task Uten_teigkopier_er_nabogrensen_ikke_kontrollert_med_årsak()
    {
        var klient = app.CreateClient();
        var prosjekt = await NyttProsjekt(klient);
        await Tegn(klient, prosjekt, Utenfor, "Garasje");

        var svar = await Analyser(klient, prosjekt);

        Assert.Empty(svar.GetProperty("funn").EnumerateArray());
        var sjekk = Assert.Single(svar.GetProperty("sjekker").EnumerateArray());
        Assert.Equal("ikke kontrollert", sjekk.GetProperty("status").GetString());
        Assert.Equal("Prosjektet har ingen teigkopier", sjekk.GetProperty("årsak").GetString());
    }

    [Fact]
    public async Task Et_prosjekt_uten_tiltaksdeler_gir_ingen_funn_og_ingen_feil()
    {
        var klient = app.CreateClient();
        var prosjekt = await NyttProsjekt(klient);
        await LeggTilEiendom(klient, prosjekt, bnr: 900);

        var svar = await Analyser(klient, prosjekt);

        Assert.Empty(svar.GetProperty("funn").EnumerateArray());
        Assert.All(svar.GetProperty("sjekker").EnumerateArray(),
            s => Assert.Equal("ok", s.GetProperty("status").GetString()));
    }

    [Fact]
    public async Task En_sjekk_som_henger_eller_feiler_stopper_ikke_resten()
    {
        await using var medFeilsjekker = app.WithWebHostBuilder(b =>
        {
            b.UseSetting("Analysis:CheckTimeout", "00:00:00.3");
            b.ConfigureTestServices(s =>
            {
                s.AddSingleton<IAnalysisCheck>(new TestSjekk("henger", _ => new TaskCompletionSource<IReadOnlyList<Funn>>().Task));
                s.AddSingleton<IAnalysisCheck>(new TestSjekk("kaster", _ => throw new InvalidOperationException("hemmelig")));
                s.AddSingleton<IAnalysisCheck>(new TestSjekk("nede", _ => throw new SourceUnavailableException(new HttpRequestException(), "NVE")));
            });
        });
        var klient = medFeilsjekker.CreateClient();
        var prosjekt = await NyttProsjekt(klient);
        await LeggTilEiendom(klient, prosjekt, bnr: 900);
        await Tegn(klient, prosjekt, EnMeterFraGrensen, "Mur 1");

        var svar = await Analyser(klient, prosjekt);

        var status = svar.GetProperty("sjekker").EnumerateArray()
            .ToDictionary(s => s.GetProperty("id").GetString()!,
                s => $"{s.GetProperty("status").GetString()}|{s.GetProperty("årsak").GetString()}");
        Assert.Equal("ok|", status["nabogrense"]);
        Assert.Equal("ikke kontrollert|Sjekken brukte for lang tid", status["henger"]);
        Assert.Equal("feil|Sjekken feilet: InvalidOperationException", status["kaster"]);
        Assert.Equal("ikke kontrollert|Får ikke svar fra NVE", status["nede"]);
        Assert.Single(svar.GetProperty("funn").EnumerateArray());
    }

    [Fact]
    public async Task Sjekkene_kjører_parallelt()
    {
        await using var medTreSjekker = app.WithWebHostBuilder(b => b.ConfigureTestServices(s =>
        {
            var treTilstede = new CountdownEvent(3);
            // Hver sjekk venter til alle tre er i gang, så de må kjøre samtidig
            for (var i = 0; i < 3; i++)
                s.AddSingleton<IAnalysisCheck>(new TestSjekk($"s{i}", async _ =>
                {
                    treTilstede.Signal();
                    await Task.Run(() => treTilstede.Wait(TimeSpan.FromSeconds(5)));
                    return treTilstede.IsSet ? [] : throw new InvalidOperationException("ikke parallelt");
                }));
        }));
        var klient = medTreSjekker.CreateClient();
        var prosjekt = await NyttProsjekt(klient);

        var svar = await Analyser(klient, prosjekt);

        Assert.Equal(["s0|ok", "s1|ok", "s2|ok"],
            svar.GetProperty("sjekker").EnumerateArray()
                .Select(s => $"{s.GetProperty("id").GetString()}|{s.GetProperty("status").GetString()}")
                .Where(s => s.StartsWith('s')).Order());
    }

    [Fact]
    public async Task Siste_analyse_lagres_per_prosjekt_og_kan_hentes_igjen_etter_omstart()
    {
        var klient = app.CreateClient();
        var prosjekt = await NyttProsjekt(klient);
        await LeggTilEiendom(klient, prosjekt, bnr: 900);
        await Tegn(klient, prosjekt, EnMeterFraGrensen, "Mur 1");
        var utført = await Analyser(klient, prosjekt);

        await using var etterOmstart = app.WithWebHostBuilder(_ => { });
        var svar = await etterOmstart.CreateClient().GetAsync($"/api/prosjekter/{prosjekt}/analyse");

        svar.EnsureSuccessStatusCode();
        var lagret = await svar.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(utført.GetRawText(), lagret.GetRawText());
        var funn = Assert.Single(lagret.GetProperty("funn").EnumerateArray());
        Assert.Equal("verifisert faktum", funn.GetProperty("merkelapp").GetString());
        Assert.Equal(1.0, funn.GetProperty("råVerdi").GetDouble(), 2);
    }

    [Fact]
    public async Task Ny_analyse_overskriver_den_forrige()
    {
        var klient = app.CreateClient();
        var prosjekt = await NyttProsjekt(klient);
        await LeggTilEiendom(klient, prosjekt, bnr: 900);
        await Tegn(klient, prosjekt, EnMeterFraGrensen, "Mur 1");
        await Analyser(klient, prosjekt);
        await Tegn(klient, prosjekt, Utenfor, "Garasje");
        var andre = await Analyser(klient, prosjekt);

        var lagret = await klient.GetFromJsonAsync<JsonElement>($"/api/prosjekter/{prosjekt}/analyse");

        Assert.Equal(2, lagret.GetProperty("funn").GetArrayLength());
        Assert.Equal(andre.GetRawText(), lagret.GetRawText());
    }

    [Fact]
    public async Task Prosjekt_uten_analyse_gir_204_og_ukjent_prosjekt_404()
    {
        var klient = app.CreateClient();
        var prosjekt = await NyttProsjekt(klient);

        Assert.Equal(System.Net.HttpStatusCode.NoContent, (await klient.GetAsync($"/api/prosjekter/{prosjekt}/analyse")).StatusCode);
        Assert.Equal(System.Net.HttpStatusCode.NotFound, (await klient.GetAsync($"/api/prosjekter/{Guid.NewGuid()}/analyse")).StatusCode);
    }

    [Fact]
    public async Task Sletter_man_prosjektet_forsvinner_analysen_med_det()
    {
        var klient = app.CreateClient();
        var prosjekt = await NyttProsjekt(klient);
        await Analyser(klient, prosjekt);

        (await klient.DeleteAsync($"/api/prosjekter/{prosjekt}")).EnsureSuccessStatusCode();

        Assert.Equal(System.Net.HttpStatusCode.NotFound, (await klient.GetAsync($"/api/prosjekter/{prosjekt}/analyse")).StatusCode);
    }

    [Fact]
    public async Task Ny_analyse_er_ikke_utdatert()
    {
        var klient = app.CreateClient();
        var prosjekt = await NyttProsjekt(klient);
        await LeggTilEiendom(klient, prosjekt, bnr: 900);
        await Tegn(klient, prosjekt, EnMeterFraGrensen, "Mur 1");

        Assert.False((await Analyser(klient, prosjekt)).GetProperty("utdatert").GetBoolean());
        Assert.False((await Hent(klient, prosjekt)).GetProperty("utdatert").GetBoolean());
    }

    [Fact]
    public async Task Endret_tiltaksdel_gjør_analysen_utdatert_og_ny_analyse_fjerner_det()
    {
        var klient = app.CreateClient();
        var prosjekt = await NyttProsjekt(klient);
        await Tegn(klient, prosjekt, EnMeterFraGrensen, "Mur 1");
        await Analyser(klient, prosjekt);
        var id = await EnTiltaksdel(klient, prosjekt);

        (await klient.PutAsJsonAsync($"/api/prosjekter/{prosjekt}/tiltaksdeler/{id}",
            new { navn = "Mur 1", geometri = JsonDocument.Parse(Utenfor).RootElement })).EnsureSuccessStatusCode();

        Assert.True((await Hent(klient, prosjekt)).GetProperty("utdatert").GetBoolean());
        await Analyser(klient, prosjekt);
        Assert.False((await Hent(klient, prosjekt)).GetProperty("utdatert").GetBoolean());
    }

    [Fact]
    public async Task Omdøpt_tiltaksdel_og_ny_henting_av_samme_teig_gjør_ikke_analysen_utdatert()
    {
        var klient = app.CreateClient();
        var prosjekt = await NyttProsjekt(klient);
        await LeggTilEiendom(klient, prosjekt, bnr: 900);
        await Tegn(klient, prosjekt, EnMeterFraGrensen, "Mur 1");
        await Analyser(klient, prosjekt);

        var id = await EnTiltaksdel(klient, prosjekt);
        (await klient.PutAsJsonAsync($"/api/prosjekter/{prosjekt}/tiltaksdeler/{id}", new { navn = "Mur 1b" })).EnsureSuccessStatusCode();
        var eiendom = (await klient.GetFromJsonAsync<JsonElement>($"/api/prosjekter/{prosjekt}/eiendommer"))
            .EnumerateArray().First().GetProperty("id").GetString();
        (await klient.DeleteAsync($"/api/prosjekter/{prosjekt}/eiendommer/{eiendom}")).EnsureSuccessStatusCode();
        await LeggTilEiendom(klient, prosjekt, bnr: 900);

        Assert.False((await Hent(klient, prosjekt)).GetProperty("utdatert").GetBoolean());
    }

    [Fact]
    public async Task Ny_eller_slettet_tiltaksdel_gjør_analysen_utdatert()
    {
        var klient = app.CreateClient();
        var prosjekt = await NyttProsjekt(klient);
        await Tegn(klient, prosjekt, EnMeterFraGrensen, "Mur 1");
        await Analyser(klient, prosjekt);

        await Tegn(klient, prosjekt, Utenfor, "Garasje");
        Assert.True((await Hent(klient, prosjekt)).GetProperty("utdatert").GetBoolean());

        await Analyser(klient, prosjekt);
        var tom = await NyttProsjekt(klient);
        await Tegn(klient, tom, Utenfor, "Garasje");
        await Analyser(klient, tom);
        (await klient.DeleteAsync($"/api/prosjekter/{tom}/tiltaksdeler/{await EnTiltaksdel(klient, tom)}")).EnsureSuccessStatusCode();
        Assert.True((await Hent(klient, tom)).GetProperty("utdatert").GetBoolean());
    }

    [Fact]
    public async Task Ny_eller_fjernet_eiendom_gjør_analysen_utdatert()
    {
        var klient = app.CreateClient();
        var prosjekt = await NyttProsjekt(klient);
        await Tegn(klient, prosjekt, EnMeterFraGrensen, "Mur 1");
        await Analyser(klient, prosjekt);

        await LeggTilEiendom(klient, prosjekt, bnr: 900);
        Assert.True((await Hent(klient, prosjekt)).GetProperty("utdatert").GetBoolean());

        await Analyser(klient, prosjekt);
        var eiendom = (await klient.GetFromJsonAsync<JsonElement>($"/api/prosjekter/{prosjekt}/eiendommer"))
            .EnumerateArray().First().GetProperty("id").GetString();
        (await klient.DeleteAsync($"/api/prosjekter/{prosjekt}/eiendommer/{eiendom}")).EnsureSuccessStatusCode();
        Assert.True((await Hent(klient, prosjekt)).GetProperty("utdatert").GetBoolean());
    }

    [Fact]
    public async Task Endret_prosjektnavn_gjør_ikke_analysen_utdatert()
    {
        var klient = app.CreateClient();
        var prosjekt = await NyttProsjekt(klient);
        await Analyser(klient, prosjekt);

        (await klient.PutAsJsonAsync($"/api/prosjekter/{prosjekt}", new { navn = "Nytt navn" })).EnsureSuccessStatusCode();

        Assert.False((await Hent(klient, prosjekt)).GetProperty("utdatert").GetBoolean());
    }

    private static Task<JsonElement> Hent(HttpClient klient, string prosjekt) =>
        klient.GetFromJsonAsync<JsonElement>($"/api/prosjekter/{prosjekt}/analyse");

    private static async Task<string> EnTiltaksdel(HttpClient klient, string prosjekt) =>
        (await klient.GetFromJsonAsync<JsonElement>($"/api/prosjekter/{prosjekt}/tiltaksdeler"))
        .EnumerateArray().First().GetProperty("id").GetString()!;

    private class TestSjekk(string id, Func<AnalyseGrunnlag, Task<IReadOnlyList<Funn>>> kjør) : IAnalysisCheck
    {
        public string Id => id;
        public string Navn => id;
        public Task<IReadOnlyList<Funn>> Kjør(AnalyseGrunnlag grunnlag, CancellationToken ct) => kjør(grunnlag);
    }

    [Fact]
    public async Task Ukjent_prosjekt_gir_404()
    {
        var svar = await app.CreateClient().PostAsync($"/api/prosjekter/{Guid.NewGuid()}/analyse", null);
        Assert.Equal(System.Net.HttpStatusCode.NotFound, svar.StatusCode);
    }

    private static async Task<string> NyttProsjekt(HttpClient klient)
    {
        var svar = await klient.PostAsJsonAsync("/api/prosjekter", new { navn = "Mur" });
        return (await svar.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetString()!;
    }

    private static async Task LeggTilEiendom(HttpClient klient, string prosjekt, int bnr) =>
        (await klient.PostAsJsonAsync(
            $"/api/prosjekter/{prosjekt}/eiendommer", new { kommunenummer = "4627", gnr = 8, bnr, festenr = 0 }))
        .EnsureSuccessStatusCode();

    private static async Task Tegn(HttpClient klient, string prosjekt, string geometri, string navn) =>
        (await klient.PostAsJsonAsync($"/api/prosjekter/{prosjekt}/tiltaksdeler",
            new { navn, tiltakstype = "mur", geometri = JsonDocument.Parse(geometri).RootElement }))
        .EnsureSuccessStatusCode();

    private static async Task<JsonElement> Analyser(HttpClient klient, string prosjekt)
    {
        var svar = await klient.PostAsync($"/api/prosjekter/{prosjekt}/analyse", null);
        svar.EnsureSuccessStatusCode();
        return await svar.Content.ReadFromJsonAsync<JsonElement>();
    }
}
