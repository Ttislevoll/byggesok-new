namespace Byggesok.Api.MapServices;

/// <summary>Mange spørsmål til samme kilde, der noen kan bli uten svar.</summary>
internal static class SourceFanOut
{
    public const int Samtidige = 6;

    public static ParallelOptions Grense(CancellationToken ct) =>
        new() { MaxDegreeOfParallelism = Samtidige, CancellationToken = ct };

    /// <summary>
    /// Svarene i samme rekkefølge som spørsmålene, der null er et spørsmål uten svar.
    /// Kommer det ingen svar, kastes feilen videre.
    /// </summary>
    public static async Task<TSvar?[]> SpørAlle<TSpørsmål, TSvar>(
        IReadOnlyList<TSpørsmål> spørsmål, Func<TSpørsmål, CancellationToken, Task<TSvar>> spør, CancellationToken ct)
        where TSvar : class
    {
        var svar = new TSvar?[spørsmål.Count];
        SourceUnavailableException? svikt = null;
        await Parallel.ForAsync(0, spørsmål.Count, Grense(ct), async (i, avbryt) =>
        {
            try
            {
                svar[i] = await spør(spørsmål[i], avbryt);
            }
            catch (SourceUnavailableException e)
            {
                svikt = e;
            }
        });
        if (svikt is not null && svar.All(s => s is null)) throw svikt;
        return svar;
    }
}
