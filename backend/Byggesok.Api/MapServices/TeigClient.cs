using System.Globalization;
using System.Text;
using System.Xml;
using System.Xml.Linq;
using Byggesok.Api.Eiendom;
using NetTopologySuite.Geometries;

namespace Byggesok.Api.MapServices;

/// <param name="Avkortet">Kilden kan ha flere teiger enn de som er med.</param>
public record TeigTreff(IReadOnlyList<IReadOnlyList<Matrikkel>> Teiger, bool Avkortet);

/// <summary>Kartverkets WFS-tjeneste Matrikkelen Eiendomskart Teig.</summary>
public class TeigClient(HttpClient klient)
{
    private const int Maksantall = 1000;

    private const string Srs = "urn:ogc:def:crs:EPSG::25832";

    private static readonly XNamespace Wfs = "http://www.opengis.net/wfs/2.0";
    private static readonly XNamespace Fes = "http://www.opengis.net/fes/2.0";
    private static readonly XNamespace Gml = "http://www.opengis.net/gml/3.2";
    private static readonly XNamespace Ows = "http://www.opengis.net/ows/1.1";
    private static readonly XNamespace App =
        "http://skjema.geonorge.no/SOSI/produktspesifikasjon/Matrikkelen-Eiendomskart-Teig/20211101";

    /// <summary>
    /// Matrikkelenhetene på hver teig som geometrien (EPSG:25832) overlapper eller rører.
    /// Teiger uten matrikkelnummer, som veier og vann, har ingen.
    /// </summary>
    public async Task<TeigTreff> BerørteTeiger(Geometry geometri, CancellationToken ct)
    {
        try
        {
            using var innhold = new StringContent(Forespørsel(geometri), Encoding.UTF8, "text/xml");
            using var svar = await klient.PostAsync("", innhold, ct);
            svar.EnsureSuccessStatusCode();
            return Les(XDocument.Parse(await svar.Content.ReadAsStringAsync(ct)), geometri);
        }
        // ArgumentException er en ring som ikke henger sammen
        catch (Exception e) when (e is XmlException or FormatException or ArgumentException
                                  || SourceRequest.UtenSvar(e, ct))
        {
            throw new SourceUnavailableException(e);
        }
    }

    private static string Forespørsel(Geometry geometri)
    {
        // Tjenesten er upålitelig når noe bare så vidt rører, så det spørres litt videre enn toleransen
        var område = (Polygon)geometri.Buffer(2 * BoundaryTolerance.Meter);
        return new XElement(Wfs + "GetFeature",
            new XAttribute("service", "WFS"),
            new XAttribute("version", "2.0.0"),
            new XAttribute("count", Maksantall),
            new XAttribute(XNamespace.Xmlns + "wfs", Wfs),
            new XAttribute(XNamespace.Xmlns + "fes", Fes),
            new XAttribute(XNamespace.Xmlns + "gml", Gml),
            new XAttribute(XNamespace.Xmlns + "app", App),
            new XElement(Wfs + "Query",
                new XAttribute("typeNames", "app:Teig"),
                new XAttribute("srsName", Srs),
                new XElement(Fes + "Filter",
                    new XElement(Fes + "Intersects",
                        new XElement(Fes + "ValueReference", "app:område"),
                        new XElement(Gml + "Polygon",
                            new XAttribute(Gml + "id", "g1"),
                            new XAttribute("srsName", Srs),
                            Ring("exterior", område.ExteriorRing),
                            område.InteriorRings.Select(hull => Ring("interior", hull)))))))
            .ToString(SaveOptions.DisableFormatting);
    }

    private static XElement Ring(string navn, LineString ring) =>
        new(Gml + navn,
            new XElement(Gml + "LinearRing",
                new XElement(Gml + "posList", string.Join(' ', ring.Coordinates.Select(c =>
                    string.Create(CultureInfo.InvariantCulture, $"{c.X} {c.Y}"))))));

    private static TeigTreff Les(XDocument svar, Geometry geometri)
    {
        var rot = svar.Root!;
        var avkortetAvKilden = rot.Descendants(Wfs + "truncatedResponse").Any();
        if (rot.Name != Wfs + "FeatureCollection"
            || !avkortetAvKilden && rot.Descendants(Ows + "ExceptionReport").Any())
            throw new FormatException("Ikke et teigsvar");

        // numberReturned er alltid 0 hos tjenesten, så medlemmene må telles
        var teiger = rot.Elements(Wfs + "member").Elements(App + "Teig").ToList();
        var berørt = teiger
            .Where(teig => Flate(teig).Distance(geometri) <= BoundaryTolerance.Meter)
            .Select(teig => (IReadOnlyList<Matrikkel>)Matrikkelenheter(teig).ToList())
            .ToList();
        return new TeigTreff(berørt, avkortetAvKilden || teiger.Count >= Maksantall);
    }

    private static Polygon Flate(XElement teig)
    {
        var flate = Del(Del(teig, App + "område"), Gml + "Polygon");
        return new Polygon(
            LesRing(Del(flate, Gml + "exterior")),
            flate.Elements(Gml + "interior").Select(LesRing).ToArray());
    }

    private static LinearRing LesRing(XElement ring)
    {
        var tall = Del(Del(ring, Gml + "LinearRing"), Gml + "posList").Value
            .Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries)
            .Select(t => double.Parse(t, CultureInfo.InvariantCulture))
            .ToArray();
        if (tall.Length % 2 != 0) throw new FormatException("Oddetall koordinater");
        return new LinearRing(tall.Chunk(2).Select(par => new Coordinate(par[0], par[1])).ToArray());
    }

    private static IEnumerable<Matrikkel> Matrikkelenheter(XElement teig) =>
        from enhet in teig.Elements(App + "matrikkelenhet").Elements(App + "Matrikkelenhet")
        let gnr = Tall(enhet, "gardsnummer")
        let bnr = Tall(enhet, "bruksnummer")
        // 0/0 og 0/1 er areal uten matrikkelnummer
        where gnr > 0 && bnr > 0
        select new Matrikkel(Del(enhet, App + "kommunenummer").Value, gnr, bnr, Tall(enhet, "festenummer"));

    /// <summary>Et element svaret må ha.</summary>
    private static XElement Del(XElement i, XName navn) =>
        i.Element(navn) ?? throw new FormatException($"Teigsvaret mangler {navn.LocalName}");

    private static int Tall(XElement enhet, string navn) =>
        (int?)enhet.Element(App + navn) ?? 0;
}
