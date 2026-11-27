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
        var nytt = await klient.PostAsJsonAsync("/api/prosjekter", new { navn, eiendom = Adressert });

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
        var svar = await klient.PostAsJsonAsync("/api/prosjekter", new { navn = "Eiendomstest", eiendom });
        svar.EnsureSuccessStatusCode();
        return (await svar.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetString()!;
    }
}
