using System.Collections.Concurrent;
using System.Text.Json.Serialization;
using Byggesok.Api.Eiendom;
using Byggesok.Api.MapServices;
using NetTopologySuite.Geometries;

namespace Byggesok.Api.Plans;

/// <summary>Slagene av arealplaner, i den rekkefølgen funnene vises.</summary>
public enum Planslag
{
    [JsonStringEnumMemberName("reguleringsplan")] Reguleringsplan,
    [JsonStringEnumMemberName("kommuneplan")] Kommuneplan,
}

/// <param name="Status">Planstatus i klartekst.</param>
public record Planforslag(
    string? Kommunenummer, string? PlanId, string? Plannavn,
    [property: JsonConverter(typeof(JsonStringEnumConverter<Planslag>))] Planslag Slag,
    string Status);

/// <param name="Ufullstendig">Det kan finnes flere planforslag enn dem i listen.</param>
public record Planforslagsliste(IReadOnlyList<Planforslag> Planforslag, bool Ufullstendig);

/// <summary>Finner planforslag som berører geometrien i et prosjekt.</summary>
public class PlanProposalService(PlanProposalClient klient, IConfiguration oppsett)
{
    /// <summary>Så lenge det spørres før man får det som er funnet, eller en feil.</summary>
    private static readonly TimeSpan Frist = TimeSpan.FromSeconds(25);

    /// <summary>Etter så mange feil på rad regnes en tjeneste som nede, og spørres ikke mer.</summary>
    private const int GirOppEtter = SourceFanOut.Samtidige;

    private record Tjeneste(Planslag Slag, string Sti, string Lag);

    // Samme avgrensning som planlagene, uten gruppen «Planer utenfor utvalget»
    private static readonly Tjeneste[] Tjenester =
    [
        new(Planslag.Reguleringsplan, "reguleringsplanforslag", "planomrade_vn2"),
        new(Planslag.Kommuneplan, "kommuneplanforslag", "kpomrade,kdpomrade"),
    ];

    /// <param name="geometrier">Tiltaksdelene og teigkopiene i prosjektet, i EPSG:25832.</param>
    public async Task<Planforslagsliste> Finn(IReadOnlyList<Geometry> geometrier, CancellationToken ct)
    {
        // Punkter nærmere hverandre enn noen få meter gir samme svar
        var punkter = geometrier
            .SelectMany(SamplePoints.For)
            .DistinctBy(p => (Math.Round(p.X / 5), Math.Round(p.Y / 5)))
            .ToList();
        // Annenhver tjeneste, så en som henger ikke bruker opp hele fristen før den andre er spurt
        var spørsmål = punkter.SelectMany(p => Tjenester.Select(t => (Tjeneste: t, Punkt: p))).ToList();

        using var frist = new CancellationTokenSource(oppsett.GetValue("PlanProposals:Deadline", Frist));
        var feilPåRad = new ConcurrentDictionary<Planslag, int>();
        var svar = await SourceFanOut.SpørAlle(spørsmål, async (s, avbryt) =>
        {
            var (tjeneste, punkt) = s;
            using var innenFristen = CancellationTokenSource.CreateLinkedTokenSource(avbryt, frist.Token);
            if (feilPåRad.GetValueOrDefault(tjeneste.Slag) >= GirOppEtter)
                throw Uteblitt(new HttpRequestException("Tjenesten regnes som nede"));
            try
            {
                innenFristen.Token.ThrowIfCancellationRequested();
                var områder = await klient.VedPunkt(tjeneste.Sti, tjeneste.Lag, punkt, innenFristen.Token);
                feilPåRad[tjeneste.Slag] = 0;
                return områder;
            }
            catch (SourceUnavailableException)
            {
                feilPåRad.AddOrUpdate(tjeneste.Slag, 1, (_, antall) => antall + 1);
                throw;
            }
            // Fristen er ute, ikke den som spurte som har gitt opp
            catch (OperationCanceledException e) when (!avbryt.IsCancellationRequested)
            {
                throw Uteblitt(e);
            }
        }, ct);

        var planforslag = spørsmål
            .SelectMany((s, i) => (svar[i] ?? []).Select(plan => (s.Tjeneste, Plan: plan)))
            // Tjenesten treffer også planområder like utenfor punktet
            .Where(f => geometrier.Any(g => f.Plan.Område.Distance(g) <= BoundaryTolerance.Meter))
            .Select(f => (f.Tjeneste, f.Plan, Status: Statustekst(f.Plan.Status)))
            // En plan kan ha flere planområder
            .DistinctBy(f => (f.Tjeneste, f.Plan.Kommunenummer, f.Plan.PlanId ?? f.Plan.Plannavn, f.Status))
            .OrderBy(f => f.Tjeneste.Slag)
            .ThenBy(f => f.Plan.Kommunenummer)
            // Kortest først, så 99 kommer før 1000
            .ThenBy(f => f.Plan.PlanId?.Length).ThenBy(f => f.Plan.PlanId, StringComparer.Ordinal)
            .ThenBy(f => f.Status, StringComparer.Ordinal)
            .Select(f => new Planforslag(
                f.Plan.Kommunenummer, f.Plan.PlanId, f.Plan.Plannavn, f.Tjeneste.Slag, f.Status))
            .ToList();
        var ufullstendig = svar.Any(s => s is null || s.Count >= PlanProposalClient.Maksantall);
        return new Planforslagsliste(planforslag, ufullstendig);
    }

    private static SourceUnavailableException Uteblitt(Exception årsak) => new(årsak, PlanProposalClient.Kilde);

    /// <summary>Kodelisten for planstatus på register.geonorge.no.</summary>
    private static string Statustekst(string? kode) => kode switch
    {
        "0" => "Planinitiativ",
        "1" => "Planlegging igangsatt",
        "2" => "Planforslag",
        "3" => "Endelig vedtatt arealplan",
        "4" => "Opphevet",
        "5" => "Utgått/erstattet",
        "6" => "Vedtatt plan med utsatt rettsvirkning",
        "9" => "Avvist",
        "10" => "Trukket/uaktuelt",
        null => "Ukjent planstatus",
        _ => $"Ukjent planstatus (kode {kode})",
    };
}
