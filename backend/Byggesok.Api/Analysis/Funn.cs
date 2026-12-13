using System.Text.Json.Serialization;
using Byggesok.Api.Eiendom;
using Byggesok.Api.Prosjekter;

namespace Byggesok.Api.Analysis;

/// <summary>Hvor sikkert et funn er. «Automatisk regelkontroll» og «AI-vurdering» kommer senere.</summary>
public enum Merkelapp
{
    [JsonStringEnumMemberName("verifisert faktum")] VerifisertFaktum,
}

public enum Sjekkstatus
{
    [JsonStringEnumMemberName("ok")] Ok,
    [JsonStringEnumMemberName("feil")] Feil,
    [JsonStringEnumMemberName("ikke kontrollert")] IkkeKontrollert,
}

/// <summary>Et funn om én tiltaksdel. Sier bare hva som er målt mot kilden.</summary>
/// <param name="RåVerdi">Det som er målt, for eksempel meter. Null når ingenting kunne måles.</param>
/// <param name="Hentet">Når kilden ble hentet.</param>
public record Funn(
    Guid TiltaksdelId, string TiltaksdelNavn, string Sjekk,
    [property: JsonConverter(typeof(JsonStringEnumConverter<Merkelapp>))] Merkelapp Merkelapp,
    string Tekst, string Kilde, DateTimeOffset Hentet, double? RåVerdi);

public record Sjekkresultat(
    string Id, string Navn,
    [property: JsonConverter(typeof(JsonStringEnumConverter<Sjekkstatus>))] Sjekkstatus Status,
    string? Årsak);

public record Analyse(DateTimeOffset Utført, IReadOnlyList<Sjekkresultat> Sjekker, IReadOnlyList<Funn> Funn, bool Utdatert = false);

/// <summary>Det sjekkene får å jobbe med.</summary>
public record AnalyseGrunnlag(IReadOnlyList<Tiltaksdel> Tiltaksdeler, IReadOnlyList<Teigkopi> Teigkopier);

/// <summary>Sjekken kan ikke kjøres, men det er ingen feil. Årsaken vises til brukeren.</summary>
public class SjekkIkkeMuligException(string årsak) : Exception(årsak);

/// <summary>En av kontrollene «Analyser tiltak» kjører.</summary>
public interface IAnalysisCheck
{
    string Id { get; }
    string Navn { get; }
    Task<IReadOnlyList<Funn>> Kjør(AnalyseGrunnlag grunnlag, CancellationToken ct);
}
