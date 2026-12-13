using System.Globalization;
using Byggesok.Api.Eiendom;
using Byggesok.Api.Prosjekter;
using NetTopologySuite.Geometries;
using NetTopologySuite.Operation.Distance;
using NetTopologySuite.Operation.Union;

namespace Byggesok.Api.Analysis;

/// <summary>Avstand fra hver tiltaksdel til kanten av teigkopiene den berører.</summary>
public class BoundaryCheck : IAnalysisCheck
{
    public string Id => "nabogrense";
    public string Navn => "Nabogrense";

    private const string Kilde = "Kartverket eiendom/v1";

    public Task<IReadOnlyList<Funn>> Kjør(AnalyseGrunnlag grunnlag, CancellationToken ct)
    {
        if (grunnlag.Teigkopier.Count == 0) throw new SjekkIkkeMuligException("Prosjektet har ingen teigkopier");

        var funn = grunnlag.Tiltaksdeler.Select(del => Mål(del, grunnlag.Teigkopier)).ToList();
        return Task.FromResult<IReadOnlyList<Funn>>(funn);
    }

    private static Funn Mål(Tiltaksdel del, IReadOnlyList<Teigkopi> teigkopier)
    {
        var berørte = teigkopier
            .Where(t => t.Geometri.Distance(del.Geometri) <= BoundaryTolerance.Meter)
            .ToList();
        if (berørte.Count == 0)
            return Lag(del, $"Ligger utenfor teigkopiene i prosjektet. Kildens nøyaktighetsklasse: {Klasser(teigkopier)}.",
                null, teigkopier.Min(t => t.Hentet));

        // Naboteiger i prosjektet regnes under ett, så grensen mellom dem teller ikke
        var kant = UnaryUnionOp.Union(berørte.Select(t => (Geometry)t.Geometri).ToList()).Boundary;
        var klasser = Klasser(berørte);
        var hentet = berørte.Min(t => t.Hentet);

        if (kant.Distance(del.Geometri) <= BoundaryTolerance.Meter)
            return Lag(del, $"Krysser eller ligger på kanten av teigen. Kildens nøyaktighetsklasse: {klasser}.", 0, hentet);

        var nærmeste = DistanceOp.NearestPoints(kant, del.Geometri);
        var meter = Ellipsoideavstand(nærmeste[0].Distance(nærmeste[1]), nærmeste[0].X);
        var avstand = meter.ToString("0.0", new CultureInfo("nb-NO"));
        return Lag(del, $"{avstand} m til nabogrensen. Kildens nøyaktighetsklasse: {klasser}.", meter, hentet);
    }

    private static string Klasser(IEnumerable<Teigkopi> teiger) =>
        string.Join(", ", teiger.Select(t => t.Nøyaktighetsklasse ?? "ikke oppgitt").Distinct());

    private static Funn Lag(Tiltaksdel del, string tekst, double? råVerdi, DateTimeOffset hentet) =>
        new(del.Id, del.Navn, "nabogrense", Merkelapp.VerifisertFaktum, tekst, Kilde, hentet, råVerdi);

    /// <summary>
    /// Rutenettavstanden i UTM 32 regnet om til avstand på ellipsoiden (ADR 0001),
    /// med skalafaktoren ved gitt østkoordinat. Det er en tilnærming, ikke en full geodetisk beregning (ADR 0001
    /// krever geodetisk). Skalafaktoren i punktet er nøyaktig nok for avstander på noen hundre meter: avviket
    /// fra ellipsoiden er langt under en millimeter, mot rundt 0,8 % uten omregning i Vardø.
    /// </summary>
    private static double Ellipsoideavstand(double rutenett, double øst)
    {
        const double k0 = 0.9996, jordradius = 6_371_000;
        var fraMidten = (øst - 500_000) / k0;
        var skala = k0 * (1 + fraMidten * fraMidten / (2 * jordradius * jordradius));
        return rutenett / skala;
    }
}
