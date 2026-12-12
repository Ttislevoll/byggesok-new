using System.Security.Cryptography;
using System.Text;
using Byggesok.Api.Eiendom;
using Byggesok.Api.Prosjekter;
using NetTopologySuite.IO;

namespace Byggesok.Api.Analysis;

/// <summary>Den siste analysen for et prosjekt. Overskrives av neste, eldre lagres ikke.</summary>
public class SisteAnalyse
{
    public Guid ProsjektId { get; set; }
    public DateTimeOffset Utført { get; set; }

    /// <summary>Avtrykk av tiltaksdelene og eiendommene analysen så. Avviker det fra nå, er analysen utdatert.</summary>
    public string Grunnlagsavtrykk { get; set; } = "";
    public List<LagretSjekk> Sjekker { get; set; } = [];
    public List<LagretFunn> Funn { get; set; } = [];

    /// <summary>
    /// Avtrykk av det en analyse bygger på: tiltaksdelene (id og geometri) og teigkopiene (matrikkelenhet, geometri
    /// og nøyaktighetsklasse). Nye, endrede og slettede gir et annet avtrykk. Navn, andre egenskaper, ny henting
    /// av en uendret teig og prosjektets navn og beskrivelse teller ikke med.
    /// </summary>
    public static string Avtrykk(IEnumerable<Tiltaksdel> deler, IEnumerable<Teigkopi> teiger)
    {
        var skriver = new WKBWriter();
        var tekst = string.Join('|',
            deler.Select(d => $"t{d.Id}:{Convert.ToHexString(skriver.Write(d.Geometri))}").Order(StringComparer.Ordinal)
                .Concat(teiger.Select(t =>
                    $"e{t.LokalId}:{t.Nøyaktighetsklasse}:{Convert.ToHexString(skriver.Write(t.Geometri))}").Order(StringComparer.Ordinal)));
        return Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(tekst)));
    }

    public static SisteAnalyse Fra(Guid prosjektId, Analyse analyse, string grunnlagsavtrykk) => new()
    {
        ProsjektId = prosjektId,
        Utført = Mikro(analyse.Utført),
        Grunnlagsavtrykk = grunnlagsavtrykk,
        Sjekker = analyse.Sjekker.Select((s, i) => new LagretSjekk
        {
            ProsjektId = prosjektId, Rekkefølge = i, SjekkId = s.Id, Navn = s.Navn, Status = s.Status, Årsak = s.Årsak,
        }).ToList(),
        Funn = analyse.Funn.Select((f, i) => new LagretFunn
        {
            ProsjektId = prosjektId, Rekkefølge = i, TiltaksdelId = f.TiltaksdelId, TiltaksdelNavn = f.TiltaksdelNavn,
            Sjekk = f.Sjekk, Merkelapp = f.Merkelapp, Tekst = f.Tekst, Kilde = f.Kilde, Hentet = Mikro(f.Hentet), RåVerdi = f.RåVerdi,
        }).ToList(),
    };

    /// <summary>Postgres lagrer mikrosekunder. Kuttes før lagring så svaret er likt det som leses senere.</summary>
    private static DateTimeOffset Mikro(DateTimeOffset t) => t.AddTicks(-(t.Ticks % 10));

    public Analyse TilAnalyse(string gjeldendeAvtrykk) => new(
        Utført,
        Sjekker.OrderBy(s => s.Rekkefølge).Select(s => new Sjekkresultat(s.SjekkId, s.Navn, s.Status, s.Årsak)).ToList(),
        Funn.OrderBy(f => f.Rekkefølge).Select(f => new Funn(
            f.TiltaksdelId, f.TiltaksdelNavn, f.Sjekk, f.Merkelapp, f.Tekst, f.Kilde, f.Hentet, f.RåVerdi)).ToList(),
        Utdatert: Grunnlagsavtrykk != gjeldendeAvtrykk);
}

public class LagretSjekk
{
    public Guid ProsjektId { get; set; }
    public int Rekkefølge { get; set; }
    public required string SjekkId { get; set; }
    public required string Navn { get; set; }
    public Sjekkstatus Status { get; set; }
    public string? Årsak { get; set; }
}

/// <summary>Tiltaksdelen er bare en id her, uten fremmednøkkel: funnet skal bli stående om tiltaksdelen slettes (da er analysen utdatert).</summary>
public class LagretFunn
{
    public Guid ProsjektId { get; set; }
    public int Rekkefølge { get; set; }
    public Guid TiltaksdelId { get; set; }
    public required string TiltaksdelNavn { get; set; }
    public required string Sjekk { get; set; }
    public Merkelapp Merkelapp { get; set; }
    public required string Tekst { get; set; }
    public required string Kilde { get; set; }
    public DateTimeOffset Hentet { get; set; }
    public double? RåVerdi { get; set; }
}
