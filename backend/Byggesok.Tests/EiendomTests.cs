using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Byggesok.Api.Database;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Byggesok.Tests;

public class EiendomTests(TestApp app) : IClassFixture<TestApp>
{
    private static readonly object Adressert = new { kommunenummer = "4627", gnr = 8, bnr = 900, festenr = 0 };
    private static readonly object FireTeiger = new { kommunenummer = "4627", gnr = 5, bnr = 2, festenr = 0 };
    private static readonly object IAnnenKommune = new { kommunenummer = "3303", gnr = 7825, bnr = 1, festenr = 0 };

    [Fact]
    public async Task Adressesøket_behandler_siste_ord_som_påbegynt_og_begrenses_til_kommunen()
    {
        var svar = await app.CreateClient().GetFromJsonAsync<JsonElement>(
            "/api/eiendommer/adresser?sok=Kleppev&kommunenummer=4627");

        Assert.Equal("Kleppevegen 100", svar.GetProperty("treff")[0].GetProperty("adressetekst").GetString());
        var kall = app.Kartverket.Kall.Last(u => u.Query.Contains("sok=")).Query;
        Assert.Contains("sok=Kleppev%2A", kall);
        Assert.Contains("kommunenummer=4627", kall);
    }

    [Fact]
    public async Task Adressesøk_krever_tre_tegn()
    {
        var svar = await app.CreateClient().GetAsync("/api/eiendommer/adresser?sok=Kl");

        Assert.Equal(HttpStatusCode.BadRequest, svar.StatusCode);
    }

    [Fact]
    public async Task Gnr_bnr_uten_kommune_søker_i_hele_landet_og_sier_at_uadresserte_mangler()
    {
        var svar = await Søk("sok=8%2F900");

        Assert.Equal(
            ["3201", "4627", "5607"],
            Treff(svar).Select(t => t.GetProperty("kommunenummer").GetString()).Order());
        Assert.Contains("4627-8/900", svar.GetProperty("merknad").GetString());
        var kall = app.Kartverket.Kall.Last(u => u.Query.Contains("gardsnummer=8")).Query;
        Assert.DoesNotContain("sok=", kall);
        Assert.DoesNotContain("festenummer", kall);
    }

    [Theory]
    [InlineData("sok=3303-7825%2F1")]
    [InlineData("sok=7825%2F1&kommunenummer=3303")]
    public async Task Uten_festenummer_vises_grunneiendommen_og_festene(string spørring)
    {
        var svar = await Søk(spørring);

        Assert.Equal(["Storgata 1 (1)", "Storgata 3 (0)"], Treff(svar).Select(Kort).Order());
    }

    [Fact]
    public async Task Med_festenummer_vises_bare_det_festet()
    {
        var svar = await Søk("sok=3303-7825%2F1%2F1");

        Assert.Equal(["Storgata 1 (1)"], Treff(svar).Select(Kort));
        Assert.Equal(1, svar.GetProperty("antall").GetInt32());
    }

    [Fact]
    public async Task En_eiendom_uten_adresse_blir_treff_når_kommunen_er_kjent()
    {
        var svar = await Søk("sok=5%2F2&kommunenummer=4627");

        var treff = Assert.Single(Treff(svar));
        Assert.Equal(JsonValueKind.Null, treff.GetProperty("adressetekst").ValueKind);
        Assert.Equal(2, treff.GetProperty("bnr").GetInt32());
        Assert.Equal(JsonValueKind.Null, svar.GetProperty("merknad").ValueKind);
    }

    [Fact]
    public async Task En_annen_kommune_enn_prosjektets_gir_ingen_treff_og_en_forklaring()
    {
        var svar = await Søk("sok=3303-7825%2F1&kommunenummer=4627");

        Assert.Empty(Treff(svar));
        Assert.Contains("annen kommune", svar.GetProperty("merknad").GetString());
    }

    [Fact]
    public async Task Et_punkt_gir_eiendommene_der()
    {
        var svar = await app.CreateClient().GetFromJsonAsync<JsonElement>(
            "/api/eiendommer/punkt?ost=291062&nord=6704337");

        var eiendom = Assert.Single(svar.EnumerateArray());
        Assert.Equal("Askøy", eiendom.GetProperty("kommunenavn").GetString());
        Assert.Equal(900, eiendom.GetProperty("bnr").GetInt32());
        Assert.Equal("Kleppevegen 100", eiendom.GetProperty("adresser")[0].GetString());
        Assert.Equal(1, eiendom.GetProperty("teiger").GetArrayLength());
    }

    [Fact]
    public async Task Et_punkt_uten_eiendom_gir_tom_liste()
    {
        var svar = await app.CreateClient().GetFromJsonAsync<JsonElement>("/api/eiendommer/punkt?ost=1&nord=1");

        Assert.Empty(svar.EnumerateArray());
    }

    [Fact]
    public async Task Flere_eiendommer_lagres_ved_opprettelse_med_hvordan_de_kom_inn()
    {
        var klient = app.CreateClient();
        var svar = await klient.PostAsJsonAsync("/api/prosjekter", new
        {
            navn = "To eiendommer",
            eiendommer = new object[]
            {
                new { kommunenummer = "4627", gnr = 8, bnr = 900, kilde = "kart" },
                FireTeiger,
            },
        });
        var id = (await svar.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetString()!;

        using var scope = app.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ByggesokDbContext>();
        var kilder = await db.Database.SqlQuery<string>(
            $"""
             SELECT "Kilde" AS "Value" FROM "ProsjektEiendommer"
             WHERE "ProsjektId" = {Guid.Parse(id)} ORDER BY "Gnr" DESC
             """).ToListAsync();
        Assert.Equal(["kart", "søk"], kilder);
    }

    [Fact]
    public async Task Avvises_én_eiendom_opprettes_ikke_prosjektet()
    {
        var klient = app.CreateClient();
        var navn = $"Halvveis {Guid.NewGuid()}";

        var svar = await klient.PostAsJsonAsync(
            "/api/prosjekter", new { navn, eiendommer = new[] { Adressert, IAnnenKommune } });

        Assert.Equal(HttpStatusCode.Conflict, svar.StatusCode);
        var alle = await klient.GetFromJsonAsync<JsonElement>("/api/prosjekter");
        Assert.DoesNotContain(alle.EnumerateArray(), p => p.GetProperty("navn").GetString() == navn);
    }

    private async Task<JsonElement> Søk(string spørring) =>
        await app.CreateClient().GetFromJsonAsync<JsonElement>($"/api/eiendommer/adresser?{spørring}");

    private static IEnumerable<JsonElement> Treff(JsonElement svar) => svar.GetProperty("treff").EnumerateArray();

    private static string Kort(JsonElement t) =>
        $"{t.GetProperty("adressetekst").GetString()} ({t.GetProperty("festenr").GetInt32()})";

    [Fact]
    public async Task En_eiendom_lagres_med_adresser_og_teigkopi_i_25832()
    {
        var klient = app.CreateClient();
        var id = await Opprett(klient);

        var svar = await klient.PostAsJsonAsync($"/api/prosjekter/{id}/eiendommer", Adressert);
        Assert.Equal(HttpStatusCode.Created, svar.StatusCode);

        var prosjekt = await klient.GetFromJsonAsync<JsonElement>($"/api/prosjekter/{id}");
        Assert.Equal("4627", prosjekt.GetProperty("kommunenummer").GetString());
        Assert.Equal("Askøy", prosjekt.GetProperty("kommunenavn").GetString());
        Assert.Equal(
            "Kleppevegen 100", prosjekt.GetProperty("eiendommer")[0].GetProperty("adresser")[0].GetString());

        var lagret = await klient.GetFromJsonAsync<JsonElement>($"/api/prosjekter/{id}/eiendommer");
        var teig = lagret[0].GetProperty("teiger")[0];
        Assert.Equal("Gult", teig.GetProperty("nøyaktighetsklasse").GetString());
        Assert.Equal(291074.42, teig.GetProperty("koordinater")[0][0][0].GetDouble());
        Assert.Equal(6704324.16, teig.GetProperty("koordinater")[0][0][1].GetDouble());

        using var scope = app.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ByggesokDbContext>();
        var srid = await db.Database.SqlQuery<int>(
            $"""
             SELECT ST_SRID(t."Geometri") AS "Value" FROM "Teigkopier" t
             JOIN "ProsjektEiendommer" e ON e."Id" = t."ProsjektEiendomId" WHERE e."ProsjektId" = {Guid.Parse(id)}
             """).SingleAsync();
        Assert.Equal(25832, srid);
    }

    [Fact]
    public async Task Alle_teigene_lagres()
    {
        var klient = app.CreateClient();
        var id = await Opprett(klient, FireTeiger);

        var lagret = await klient.GetFromJsonAsync<JsonElement>($"/api/prosjekter/{id}/eiendommer");

        Assert.Equal(4, lagret[0].GetProperty("teiger").GetArrayLength());
        Assert.Empty(lagret[0].GetProperty("adresser").EnumerateArray());
    }

    [Fact]
    public async Task Festegrunnens_teig_følger_ikke_med_grunneiendommen()
    {
        var oppslag = await app.CreateClient().GetFromJsonAsync<JsonElement>("/api/eiendommer/3303/7825/1/0");

        Assert.Equal(1, oppslag.GetProperty("teiger").GetArrayLength());
        Assert.Equal("Kongsberg", oppslag.GetProperty("kommunenavn").GetString());
        // Heller ikke festegrunnens adresse
        Assert.Equal(["Storgata 3"], oppslag.GetProperty("adresser").EnumerateArray().Select(a => a.GetString()));
    }

    [Fact]
    public async Task Samme_eiendom_og_annen_kommune_avvises()
    {
        var klient = app.CreateClient();
        var url = $"/api/prosjekter/{await Opprett(klient, Adressert)}/eiendommer";

        Assert.Equal(HttpStatusCode.Conflict, (await klient.PostAsJsonAsync(url, Adressert)).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await klient.PostAsJsonAsync(url, IAnnenKommune)).StatusCode);
    }

    [Fact]
    public async Task Kommunen_nullstilles_når_siste_eiendom_fjernes()
    {
        var klient = app.CreateClient();
        var id = await Opprett(klient, Adressert);
        await klient.PostAsJsonAsync($"/api/prosjekter/{id}/eiendommer", FireTeiger);
        var eiendommer = await klient.GetFromJsonAsync<JsonElement>($"/api/prosjekter/{id}/eiendommer");

        await klient.DeleteAsync($"/api/prosjekter/{id}/eiendommer/{eiendommer[0].GetProperty("id")}");
        var medÉn = await klient.GetFromJsonAsync<JsonElement>($"/api/prosjekter/{id}");
        Assert.Equal("4627", medÉn.GetProperty("kommunenummer").GetString());

        await klient.DeleteAsync($"/api/prosjekter/{id}/eiendommer/{eiendommer[1].GetProperty("id")}");
        var uten = await klient.GetFromJsonAsync<JsonElement>($"/api/prosjekter/{id}");
        Assert.Equal(JsonValueKind.Null, uten.GetProperty("kommunenummer").ValueKind);
        Assert.Equal(JsonValueKind.Null, uten.GetProperty("kommunenavn").ValueKind);
    }

    [Fact]
    public async Task Eiendom_uten_teig_avvises()
    {
        var klient = app.CreateClient();
        var id = await Opprett(klient);

        var svar = await klient.PostAsJsonAsync(
            $"/api/prosjekter/{id}/eiendommer", new { kommunenummer = "4627", gnr = 999, bnr = 999 });

        Assert.Equal(HttpStatusCode.NotFound, svar.StatusCode);
        Assert.Contains("Fant ingen teiggrense", await svar.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task Svikter_en_kilde_lagres_ingenting()
    {
        await using var utenAdresser = new TestApp();
        await utenAdresser.InitializeAsync();
        utenAdresser.Kartverket.AdresserSvikter = true;
        var klient = utenAdresser.CreateClient();
        var id = await Opprett(klient);
        var navn = $"Uten kilde {Guid.NewGuid()}";

        var leggTil = await klient.PostAsJsonAsync($"/api/prosjekter/{id}/eiendommer", Adressert);
        var nytt = await klient.PostAsJsonAsync("/api/prosjekter", new { navn, eiendommer = new[] { Adressert } });

        Assert.Equal(HttpStatusCode.BadGateway, leggTil.StatusCode);
        Assert.Equal(HttpStatusCode.BadGateway, nytt.StatusCode);
        var lagret = await klient.GetFromJsonAsync<JsonElement>($"/api/prosjekter/{id}/eiendommer");
        Assert.Equal(0, lagret.GetArrayLength());
        var alle = await klient.GetFromJsonAsync<JsonElement>("/api/prosjekter");
        Assert.DoesNotContain(alle.EnumerateArray(), p => p.GetProperty("navn").GetString() == navn);
    }

    [Fact]
    public async Task Et_prosjekt_med_eiendom_kan_slettes()
    {
        var klient = app.CreateClient();
        var id = await Opprett(klient, Adressert);

        var svar = await klient.DeleteAsync($"/api/prosjekter/{id}");

        Assert.Equal(HttpStatusCode.NoContent, svar.StatusCode);
    }

    private static async Task<string> Opprett(HttpClient klient, object? eiendom = null)
    {
        var svar = await klient.PostAsJsonAsync("/api/prosjekter", new { navn = "Eiendomstest", eiendommer = eiendom is null ? null : new[] { eiendom } });
        svar.EnsureSuccessStatusCode();
        return (await svar.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetString()!;
    }
}
