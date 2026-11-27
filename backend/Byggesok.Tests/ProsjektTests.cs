using System.Net;
using System.Net.Http.Json;

namespace Byggesok.Tests;

public class ProsjektTests(TestApp app) : IClassFixture<TestApp>
{
    [Fact]
    public async Task Et_opprettet_prosjekt_overlever_omstart()
    {
        var svar = await app.CreateClient().PostAsJsonAsync(
            "/api/prosjekter", new { navn = "Mur mot veien", beskrivelse = "Støttemur" });
        Assert.Equal(HttpStatusCode.Created, svar.StatusCode);
        var opprettet = await svar.Content.ReadFromJsonAsync<Prosjekt>();

        await using var etterOmstart = new TestApp();
        var lest = await etterOmstart.CreateClient().GetFromJsonAsync<Prosjekt>($"/api/prosjekter/{opprettet!.Id}");

        Assert.Equal("Mur mot veien", lest!.Navn);
        Assert.Equal("Støttemur", lest.Beskrivelse);
        Assert.Equal("4627", lest.Kommunenummer);
    }

    [Fact]
    public async Task Listen_viser_sist_endrede_prosjekt_først()
    {
        var klient = app.CreateClient();
        var første = await Opprett(klient, "Første");
        var andre = await Opprett(klient, "Andre");
        await klient.PutAsJsonAsync($"/api/prosjekter/{første.Id}", new { navn = "Første, endret" });

        var liste = await klient.GetFromJsonAsync<List<Prosjekt>>("/api/prosjekter");
        var mine = liste!.Where(p => p.Id == første.Id || p.Id == andre.Id).Select(p => p.Navn);

        Assert.Equal(["Første, endret", "Andre"], mine);
    }

    [Fact]
    public async Task Navn_og_beskrivelse_kan_endres()
    {
        var klient = app.CreateClient();
        var prosjekt = await Opprett(klient, "Gammelt navn");

        var svar = await klient.PutAsJsonAsync(
            $"/api/prosjekter/{prosjekt.Id}", new { navn = " Nytt navn ", beskrivelse = "Ny tekst" });
        Assert.Equal(HttpStatusCode.OK, svar.StatusCode);

        var lest = await klient.GetFromJsonAsync<Prosjekt>($"/api/prosjekter/{prosjekt.Id}");
        Assert.Equal("Nytt navn", lest!.Navn);
        Assert.Equal("Ny tekst", lest.Beskrivelse);
    }

    [Fact]
    public async Task Tom_beskrivelse_lagres_som_ingen_beskrivelse()
    {
        var svar = await app.CreateClient().PostAsJsonAsync("/api/prosjekter", new { navn = "X", beskrivelse = "  " });

        Assert.Null((await svar.Content.ReadFromJsonAsync<Prosjekt>())!.Beskrivelse);
    }

    [Fact]
    public async Task Et_slettet_prosjekt_finnes_ikke_lenger()
    {
        var klient = app.CreateClient();
        var prosjekt = await Opprett(klient, "Skal slettes");

        var svar = await klient.DeleteAsync($"/api/prosjekter/{prosjekt.Id}");
        Assert.Equal(HttpStatusCode.NoContent, svar.StatusCode);

        var etter = await klient.GetAsync($"/api/prosjekter/{prosjekt.Id}");
        Assert.Equal(HttpStatusCode.NotFound, etter.StatusCode);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public async Task Prosjekt_uten_navn_avvises(string navn)
    {
        var klient = app.CreateClient();
        var prosjekt = await Opprett(klient, "Har navn");

        var ny = await klient.PostAsJsonAsync("/api/prosjekter", new { navn });
        var endring = await klient.PutAsJsonAsync($"/api/prosjekter/{prosjekt.Id}", new { navn });

        Assert.Equal(HttpStatusCode.BadRequest, ny.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, endring.StatusCode);
    }

    [Fact]
    public async Task Ukjent_prosjekt_kan_verken_endres_eller_slettes()
    {
        var klient = app.CreateClient();
        var url = $"/api/prosjekter/{Guid.NewGuid()}";

        Assert.Equal(HttpStatusCode.NotFound, (await klient.PutAsJsonAsync(url, new { navn = "X" })).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await klient.DeleteAsync(url)).StatusCode);
    }

    [Fact]
    public async Task Kommunen_hentes_fra_innstillingene()
    {
        var kommune = await app.CreateClient().GetFromJsonAsync<Kommune>("/api/kommune");

        Assert.Equal("4627", kommune!.Nummer);
        Assert.Equal("Askøy", kommune.Navn);
        Assert.Equal([284065, 6714636], kommune.Senter);
    }

    private static async Task<Prosjekt> Opprett(HttpClient klient, string navn)
    {
        var svar = await klient.PostAsJsonAsync("/api/prosjekter", new { navn });
        return (await svar.Content.ReadFromJsonAsync<Prosjekt>())!;
    }

    private record Kommune(string Nummer, string Navn, double[] Senter);

    private record Prosjekt(Guid Id, string Navn, string? Beskrivelse, string Kommunenummer);
}
