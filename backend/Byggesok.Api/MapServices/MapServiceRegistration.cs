namespace Byggesok.Api.MapServices;

public static class MapServiceRegistration
{
    public static IServiceCollection AddMapServices(this IServiceCollection services)
    {
        Legg<AddressClient>(services, "https://ws.geonorge.no/adresser/v1/");
        Legg<EiendomClient>(services, "https://api.kartverket.no/eiendom/v1/");
        Legg<KommuneClient>(services, "https://ws.geonorge.no/kommuneinfo/v1/");
        Legg<TeigClient>(services, "https://wfs.geonorge.no/skwms1/wfs.matrikkelen-eiendomskart-teig");
        // Navnet sier bare hvilken app som spør
        Legg<PlanProposalClient>(services, "https://nap.ft.dibk.no/services/wms/")
            .ConfigureHttpClient(klient => klient.DefaultRequestHeaders.UserAgent.ParseAdd("Byggesok"));
        return services;
    }

    private static IHttpClientBuilder Legg<T>(IServiceCollection services, string adresse) where T : class =>
        services.AddHttpClient<T>(klient =>
        {
            klient.BaseAddress = new Uri(adresse);
            klient.Timeout = TimeSpan.FromSeconds(15);
        });
}
