using Byggesok.Api.Eiendom;

namespace Byggesok.Api.Prosjekter;

public record EiendomSammendrag(Guid Id, int Gnr, int Bnr, int Festenr, IReadOnlyList<string> Adresser);

public record ProsjektSvar(
    Guid Id, string Navn, string? Beskrivelse, string? Kommunenummer, string? Kommunenavn,
    DateTimeOffset Opprettet, DateTimeOffset Endret, IReadOnlyList<EiendomSammendrag> Eiendommer)
{
    public static ProsjektSvar Fra(Prosjekt p) =>
        new(p.Id, p.Navn, p.Beskrivelse, p.Kommunenummer, p.Kommunenavn, p.Opprettet, p.Endret,
            p.Eiendommer
                .OrderBy(e => e.LagtTil)
                .Select(e => new EiendomSammendrag(e.Id, e.Gnr, e.Bnr, e.Festenr, e.Adresser))
                .ToList());
}

public record LagretEiendomSvar(
    Guid Id, string Kommunenummer, int Gnr, int Bnr, int Festenr, IReadOnlyList<string> Adresser,
    DateTimeOffset Hentet, IReadOnlyList<TeigSvar> Teiger)
{
    public static LagretEiendomSvar Fra(ProsjektEiendom e) =>
        new(e.Id, e.Kommunenummer, e.Gnr, e.Bnr, e.Festenr, e.Adresser,
            e.Teiger.Count > 0 ? e.Teiger.Min(t => t.Hentet) : e.LagtTil,
            e.Teiger
                .Select(t => new TeigSvar(
                    TeigSvar.Ringer(t.Geometri), t.Nøyaktighetsklasse, t.FlereMatrikkelenheter,
                    t.UregistrertJordsameie))
                .ToList());
}
