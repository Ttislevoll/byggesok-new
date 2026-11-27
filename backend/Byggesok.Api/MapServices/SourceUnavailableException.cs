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
        // TaskCanceledException uten avbrutt ct er tidsavbrudd
        catch (Exception e) when (e is HttpRequestException or JsonException or TaskCanceledException
                                  && !ct.IsCancellationRequested)
        {
            throw new SourceUnavailableException(e);
        }
    }
}
