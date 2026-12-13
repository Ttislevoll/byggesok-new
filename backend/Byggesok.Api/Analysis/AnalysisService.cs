using Byggesok.Api.MapServices;

namespace Byggesok.Api.Analysis;

/// <summary>Kjører alle sjekkene parallelt. En sjekk som feiler eller bruker for lang tid, stopper ikke resten.</summary>
public class AnalysisService(IEnumerable<IAnalysisCheck> sjekker, IConfiguration oppsett)
{
    private static readonly TimeSpan Tidsgrense = TimeSpan.FromSeconds(20);

    public async Task<Analyse> Kjør(AnalyseGrunnlag grunnlag, CancellationToken ct)
    {
        var tidsgrense = oppsett.GetValue("Analysis:CheckTimeout", Tidsgrense);
        var utfall = await Task.WhenAll(sjekker.Select(s => Task.Run(() => KjørÉn(s, grunnlag, tidsgrense, ct), ct)));
        return new Analyse(
            DateTimeOffset.UtcNow,
            utfall.Select(u => u.Resultat).ToList(),
            utfall.SelectMany(u => u.Funn).ToList());
    }

    private static async Task<(Sjekkresultat Resultat, IReadOnlyList<Funn> Funn)> KjørÉn(
        IAnalysisCheck sjekk, AnalyseGrunnlag grunnlag, TimeSpan tidsgrense, CancellationToken ct)
    {
        using var frist = CancellationTokenSource.CreateLinkedTokenSource(ct);
        frist.CancelAfter(tidsgrense);
        (Sjekkresultat, IReadOnlyList<Funn>) Uten(Sjekkstatus status, string årsak) =>
            (new Sjekkresultat(sjekk.Id, sjekk.Navn, status, årsak), []);
        try
        {
            // Racer mot fristen, så en sjekk som ikke tar imot avbrudd likevel slipper taket
            var arbeid = sjekk.Kjør(grunnlag, frist.Token);
            var ferdig = await Task.WhenAny(arbeid, Task.Delay(Timeout.Infinite, frist.Token));
            if (ferdig != arbeid) throw new OperationCanceledException(frist.Token);
            return (new Sjekkresultat(sjekk.Id, sjekk.Navn, Sjekkstatus.Ok, null), await arbeid);
        }
        catch (Exception e) when (e is SjekkIkkeMuligException or SourceUnavailableException)
        {
            return Uten(Sjekkstatus.IkkeKontrollert, e.Message);
        }
        catch (OperationCanceledException) when (!ct.IsCancellationRequested)
        {
            return Uten(Sjekkstatus.IkkeKontrollert, "Sjekken brukte for lang tid");
        }
        catch (Exception e) when (e is not OperationCanceledException)
        {
            // Bare typen, så verken meldingen eller stacktrace lekker til brukeren
            return Uten(Sjekkstatus.Feil, $"Sjekken feilet: {e.GetType().Name}");
        }
    }
}
