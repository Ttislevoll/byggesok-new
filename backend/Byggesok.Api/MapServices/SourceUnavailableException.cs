using System.Net.Http.Json;
using System.Text.Json;

namespace Byggesok.Api.MapServices;

/// <summary>En offentlig tjeneste svarte ikke, eller svarte med noe vi ikke forstår.</summary>
public class SourceUnavailableException(Exception indre) : Exception("Får ikke svar fra Kartverket", indre);

internal static class SourceRequest
{
    public static async Task<T> Hent<T>(this HttpClient klient, string url, CancellationToken ct)
    {
        try
        {
            return await klient.GetFromJsonAsync<T>(url, ct) ?? throw new JsonException("Tomt svar");
        }
        catch (Exception e) when (e is JsonException || UtenSvar(e, ct))
        {
            throw new SourceUnavailableException(e);
        }
    }

    /// <summary>Kilden svarte ikke, eller ikke tidsnok.</summary>
    public static bool UtenSvar(Exception e, CancellationToken ct) =>
        // TaskCanceledException uten avbrutt ct er tidsavbrudd
        e is HttpRequestException or TaskCanceledException && !ct.IsCancellationRequested;
}
