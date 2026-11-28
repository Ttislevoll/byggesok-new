using Byggesok.Api.Eiendom;
using Byggesok.Api.MapServices;
using NetTopologySuite.Geometries;

namespace Byggesok.Api.Plans;

/// <param name="Slag">reguleringsplan eller kommuneplan.</param>
/// <param name="Status">Planstatus i klartekst.</param>
public record Planforslag(string? Kommunenummer, string? PlanId, string? Plannavn, string Slag, string Status);

/// <param name="Ufullstendig">Det kan finnes flere planforslag enn dem i listen.</param>
public record Planforslagsliste(IReadOnlyList<Planforslag> Planforslag, bool Ufullstendig);

/// <summary>Finner planforslag som berører geometrien i et prosjekt.</summary>
public class PlanProposalService(PlanProposalClient klient)
{
    private const int Samtidige = 6;

    private record Tjeneste(string Slag, string Sti, string Lag);

    // Samme avgrensning som planlagene, uten gruppen «Planer utenfor utvalget»
    private static readonly Tjeneste[] Tjenester =
    [
        new("reguleringsplan", "reguleringsplanforslag", "planomrade_vn2"),
        new("kommuneplan", "kommuneplanforslag", "kpomrade,kdpomrade"),
    ];

    /// <param name="geometrier">Tiltaksdelene og teigkopiene i prosjektet, i EPSG:25832.</param>
    public async Task<Planforslagsliste> Finn(IReadOnlyList<Geometry> geometrier, CancellationToken ct)
    {
        // Punkter nærmere hverandre enn noen få meter gir samme svar
        var punkter = geometrier
            .SelectMany(SamplePoints.For)
            .DistinctBy(p => (Math.Round(p.X / 5), Math.Round(p.Y / 5)))
            .ToList();
        var spørsmål = Tjenester.SelectMany(t => punkter.Select(p => (Tjeneste: t, Punkt: p))).ToList();

        // null er et spørsmål uten svar
        var svar = new IReadOnlyList<PlanOmråde>?[spørsmål.Count];
        SourceUnavailableException? svikt = null;
        var grense = new ParallelOptions { MaxDegreeOfParallelism = Samtidige, CancellationToken = ct };
        await Parallel.ForAsync(0, spørsmål.Count, grense, async (i, avbryt) =>
        {
            var (tjeneste, punkt) = spørsmål[i];
            try
            {
                svar[i] = await klient.VedPunkt(tjeneste.Sti, tjeneste.Lag, punkt, avbryt);
            }
            catch (SourceUnavailableException e)
            {
                svikt = e;
            }
        });
        if (svikt is not null && svar.All(s => s is null)) throw svikt;

        var planforslag = spørsmål
            .SelectMany((s, i) => (svar[i] ?? []).Select(plan => (s.Tjeneste, Plan: plan)))
            // Tjenesten treffer også planområder like utenfor punktet
            .Where(f => geometrier.Any(g => f.Plan.Område.Distance(g) <= BoundaryTolerance.Meter))
            .Select(f => (f.Tjeneste, f.Plan, Status: Statustekst(f.Plan.Status)))
            // En plan kan ha flere planområder
            .DistinctBy(f => (f.Tjeneste, f.Plan.Kommunenummer, f.Plan.PlanId ?? f.Plan.Plannavn, f.Status))
            .OrderBy(f => Array.IndexOf(Tjenester, f.Tjeneste))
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
