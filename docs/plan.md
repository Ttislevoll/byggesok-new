# Plan for Byggesøk

Kravene står i [desc.md](../desc.md), begrepene i [GLOSSARY.md](../GLOSSARY.md) og de største beslutningene i [adr/](adr/).

## Milepæl 1

**Status: ferdig.** Trinn 1–11 er gjennomført (trinn 5 er utsatt med vilje), testene er grønne, og feilstripen er prøvd for hånd.

En fungerende webapp med kart, eiendomssøk, tegneverktøy, beregning og prosjektlagring i hele Norge, med mur som første tiltakstype for analyse og rapport. Askøy (4627) er første kommune med plandokumenter.

### Avgrensning

- Én bruker, lokalt, uten innlogging. Prosjektet får et eierfelt, så innlogging kan komme senere.
- Tiltakstypene mur, garasje, tilbygg, pergola og balkong kan velges, tegnes og lagres. Bare analyse og rapport er begrenset til mur. Tegneverktøy og datamodell er generelle.
- Kart, søk og prosjekter dekker hele landet. Bare opplastingen av plandokumenter (PDF) begynner med Askøy alene.
- Et prosjekt hører til én kommune, bestemt av den første eiendommen. Frem til da har det ingen.
- «Analyser tiltak» viser at analyse ikke er tilgjengelig, og at ingenting er kontrollert.
- Ikke med: analyse, AI, rapporter, flyfoto, satellittbilde og ortofoto, utrulling.

### Teknikk

| Del | Valg |
|---|---|
| Backend | .NET 10, ett prosjekt og ett testprosjekt |
| Data | EF Core, NetTopologySuite, lokal PostgreSQL 16 med PostGIS (ikke Docker) |
| Frontend | Vite, React, TypeScript, TanStack Query, Tailwind, shadcn/ui |
| Kart | OpenLayers i EPSG:25832 |
| Tester | xUnit mot egen testdatabase, Vitest |

Fil- og mappenavn er på engelsk (`Migrations`, `StatusController`, `MapView`), unntatt når de er oppkalt etter en entitet eller et begrep i domenet (`Prosjekt`, `Eiendom`, `Kommune`).

```
backend/
  Byggesok.Api/
    Prosjekter/      prosjekter og tiltaksdeler
    Eiendom/         søk, teiger, forslag fra tegning
    Plans/           planforslag
    MapServices/     klienter mot offentlige tjenester
    Database/        DbContext og Migrations
  Byggesok.Tests/
frontend/src/
  map/  drawing/  eiendom/  layers/  plans/  prosjekter/  analysis/
```

### Datamodell

| Entitet | Innhold |
|---|---|
| Prosjekt | navn, beskrivelse, kommunenummer, kommunenavn, eier, opprettet, endret |
| ProsjektEiendom | kommunenummer, gnr, bnr, festenr, adresser, kilde (søk, kart, forslag) |
| Teigkopi | geometri (25832), hentedato, kilde, nøyaktighetsopplysninger fra kilden |
| Tiltaksdel | tiltakstype, navn, beskrivelse, geometri (punkt, linje, polygon i 25832), oppgitt lengde, grunnflate og høyde, materiale, merknad |

- Kommunenummer ligger også på hver ProsjektEiendom, så kommunekryssende prosjekter kan støttes senere.
- Beregnet lengde og areal utledes av geometrien og kopieres aldri inn i oppgitte mål.
- Tomme oppgitte mål kan lagres, men markeres «Mangler». En linje har ikke beregnet areal.
- Feltene på Tiltaksdel gjelder alle tiltakstyper. Felter som bare gjelder én type, holdes adskilt fra den, så nye typer ikke endrer kjernen.
- Hvilke eiendommer en tiltaksdel berører, beregnes fra geometrien og teigkopiene.

### Skjermbilde

| Side | Innhold |
|---|---|
| `/` | Alle prosjekter som kort, sist endrede først, og «Nytt prosjekt», som åpner en dialog |
| `/prosjekter/{id}` | Kartvisningen med prosjektet |

Kartvisningen har tre kolonner:

| Venstre | Midten | Høyre |
|---|---|---|
| Prosjektinfo, eiendomsliste, tiltakstype, liste over tiltaksdeler, kartlag | Kart, eiendomssøk, tegneverktøy, måling, zoom | Valgt tiltaksdel, geometri, redigering, plass for analyseresultater, «Analyser tiltak» |

Alle sider har et toppfelt med navnet «Byggesøk» (midlertidig logo) og «Logg ut», som ikke gjør noe ennå.

Norsk grensesnitt for store PC-skjermer.

### Datakilder

| Behov | Kilde | Status |
|---|---|---|
| Bakgrunnskart | Kartverket WMTS, `utm32n` | Capabilities sjekket |
| Adressesøk | `ws.geonorge.no/adresser/v1` | Svarer for hele landet |
| Teiggrenser | `api.kartverket.no/eiendom/v1` | Område og nøyaktighetsklasse per teig, svarer for 4627 |
| Kommuneliste | `ws.geonorge.no/kommuneinfo/v1` | Svarer med listen over kommuner |
| Eiendom fra klikk og tegning | `eiendom/v1/punkt/omrader` | I bruk for klikk |
| Eiendomsgrenser i kartet | Kartverket WMS Matrikkelkart | I bruk |
| Berørte eiendommer fra tegning | `wfs.geonorge.no/skwms1/wfs.matrikkelen-eiendomskart-teig` | Skjæring med linje svarer for 4627 |
| Reguleringsplan, kommuneplan og planforslag | DiBK NAP WMS | Gir bilde over Askøy i 25832. Begrenset til Norge digitalt-parter, se åpne spørsmål |
### Trinn

Hvert trinn avsluttes med noe du kan prøve, og testene skal være grønne.

| # | Trinn | Ferdig når |
|---|---|---|
| 1 | **Grunnmur**: prosjektstruktur, PostGIS (`sudo apt install postgresql-16-postgis-3`), databaser for utvikling og test, hemmeligheter utenfor git | Frontend henter svar fra backend, og backend bekrefter PostGIS |
| 2 | **Kart**: tre kolonner, Kartverkets kart i 25832 over hele Norge, zoom og panorering | Du kan navigere i kartet og se koordinater |
| 3 | **Prosjekter**: forside med prosjektkort, opprette, åpne, endre navn, slette | Et prosjekt overlever omstart |
| 4 | **Eiendomssøk**: adresse og gnr/bnr i ett felt, treffliste, zoom, teiggrense, eiendomsinfo, legg til i prosjekt | En ekte eiendom på Askøy ligger lagret med teigkopi |
| 5 | **Oppdater teigkopi**: utsatt, trengs ikke nå. Ferske grenser får man ved å fjerne eiendommen og legge den til igjen | En lagret teigkopi kan hentes på nytt |
| 6 | **Tegning**: punkt, linje, polygon, navn, tiltakstype mur, lagring fra dialog, med varsel når en tegning ikke er lagret | Tegningen åpnes igjen med identiske koordinater (testet) |
| 7 | **Redigering**: endre punkter, flytte, slette, angre og gjør om | Angre virker for alle endringer siden prosjektet ble åpnet |
| 8 | **Mål og egenskaper**: beregnet lengde og areal, oppgitte mål, murfelter, geometrivisning, måleverktøy | Beregnede og oppgitte verdier kan ikke forveksles |
| 8b | **Tiltakstyper og generelle felter**: fem tiltakstyper, typen kan byttes, felter etter geometritype | Alle typene kan velges og byttes, og «Oppgitt av deg» gir mening for punkt, linje og flate |
| 9 | **Forslag fra tegning**: berørte eiendommer, bekreft for å legge til, varsel når noe ligger utenfor prosjektets eiendommer | En kabel over flere eiendommer foreslår alle |
| 10 | **Kartlag**: av og på for eiendomsgrenser, prosjektets eiendommer, tiltaksdeler, reguleringsplan og kommuneplan, og varsel om planforslag | Planlagene vises riktig plassert på Askøy |
| 11 | **Avslutning**: «Analyser tiltak» og feilmeldinger når kartkilder er nede | «Analyser tiltak» viser at ingenting er kontrollert, og bakgrunnskartet og eiendomsgrensene sier fra når kilden ikke svarer, testet automatisk og prøvd for hånd ved å blokkere tjenesten |

### Avklaringer for trinn 4

- Søket dekker hele landet. Adressefeltet står på prosjektsiden.
- Den første eiendommen setter prosjektets kommunenummer. Eiendommer fra andre kommuner avvises.
- Eiendomsinfo er gnr, bnr, eventuelt festenr, adresser og kildens nøyaktighetsopplysninger. Seksjonsnummer utelates i trinn 4.
- Ett søkefelt for adresse og matrikkelnummer. Ingen kommunevelger eller egne felter for gnr, bnr og festenr.
- Adressesøket begrenses til prosjektets kommune når den er satt. De 20 første treffene vises, med totalt antall.
- Matrikkeloppslaget filtreres på nøyaktig festenummer.
- Alle adressene til en eiendom lagres.
- Når den siste eiendommen fjernes, mister prosjektet kommunen.
- Kildens nøyaktighetsklasse vises ordrett, uten tolkning, med merknad om at grensene kan være upresise og ikke er juridisk dokumentert. «Flere matrikkelenheter» og «uregistrert jordsameie» gir varsel.
- En eiendom uten teig avvises med «Fant ingen teiggrense».
- Matrikkelnummer skrives `8/900`, `8/900/1` eller `4627-8/900`. Kommunenavn tolkes ikke. Uten festenummer vises grunneiendommen og festene.
- Med kjent kommune (fra prosjektet eller skrevet foran) vises også eiendommer uten adresse. Ellers vises bare adresserte, med en forklaring.
- Adressesøket gir forslag fra tre tegn, etter en kort pause. Det siste ordet regnes som påbegynt (`*`). Forslagslisten er trefflisten, uten søkeknapp. Kartet flytter seg først når man velger, med mus eller piltaster og Enter.
- Hver rad i trefflisten har «Legg til». Etter tillegg tømmes søkefeltet. Søketreffene tegnes ikke på kartet før man velger ett.
- Fra omtrent målestokk 1:5000 vises eiendomsgrensene, og et klikk i kartet åpner en boks med eiendommene i punktet og «Legg til». Kartet blir stående etter tillegg derfra.
- Hover fremhever eiendommer som er lagt til, begge veier mellom listen og kartet.
- Backend gjør alle kall mot Kartverket og henter selv teigene når en eiendom legges til.
- Valg av et treff zoomer til eiendommen, forhåndsviser alle teigene og viser eiendomsinfo med «Legg til i prosjekt». Ingenting lagres før man trykker.
- Et åpnet prosjekt zoomer til sine eiendommer og tegner dem med en annen stil enn forhåndsvisningen. Klikk i listen zoomer og viser info med hentedato.
- Søk og valgt treff ligger i en egen boks øverst til venstre på kartet, og søket er alltid synlig. Et valgt treff kan lukkes. Eiendomslisten ligger i venstre kolonne, der et klikk på en eiendom åpner informasjonen inne i raden.
- En eiendom kan fjernes fra prosjektet, etter bekreftelse.
- Svikter en av kildene under «Legg til», lagres ingenting, og det vises en feilmelding.
- Prosjektkortene viser kommunenavn og én adresse per eiendom (gnr/bnr hvis den mangler), maks tre linjer, så «og N til».
- Alle teigene til en eiendom lagres, hver som sin egen teigkopi.
- Samme eiendom kan ikke legges til to ganger i et prosjekt.

### Avklaringer for trinn 6

- «Nytt prosjekt» åpner en dialog med navn (påkrevd) og beskrivelse (valgfri), og går deretter til `/prosjekter/{id}`. `/prosjekter/ny` er fjernet, og ingen eiendom kreves.
- Punkt, linje eller flate velges i en verktøylinje på kartet. Verktøyet slås av etter én tegning. Esc avbryter, Backspace fjerner siste punkt.
- Tegning starter fra omtrent målestokk 1:5000. En påbegynt tegning kan fullføres selv om man zoomer ut.
- Det er lov å tegne utenfor eiendommene og kommunen.
- Pekeren fester seg bare til egne tiltaksdeler, ikke til eiendomsgrenser.
- En tiltaksdel har én geometri uten hull. Flater med kryssende kanter avvises før dialogen.
- Etter tegningen kommer en dialog med navn («Mur 1»), tiltakstype og valgfri beskrivelse, med «Lagre» og «Forkast». Den lukkes ikke ved klikk utenfor. Feiler lagringen, blir den stående.
- Varsel gis når man forlater siden midt i en tegning eller med dialogen åpen.
- Koordinatene lagres uten avrunding.
- Tiltaksdelene listes i venstre kolonne under eiendommene. Valgt tiltaksdel vises i høyre, der navn og beskrivelse kan endres og den kan slettes etter bekreftelse.
- Klikk på en tiltaksdel i kartet velger den. Eiendomsboksen åpner bare utenfor tiltaksdelene, og ikke under tegning.
- Et åpnet prosjekt zoomer til eiendommene og tiltaksdelene.
- Endring av geometri og angre kommer i trinn 7, merknad og murfelter i trinn 8, forslagsliste over berørte eiendommer i trinn 9.

### Avklaringer for trinn 7

- Angre og gjør om gjelder bare tiltaksdelene: ny tegning, endret geometri, endret navn eller beskrivelse, og sletting. Eiendommer og prosjektinfo er ikke med, og sletting av prosjektet kan ikke angres.
- Hver ferdig endring (et punkt dratt og sluppet, en flytting) lagres med en gang. Dialogen ved ny tegning og «Lagre» for navn og beskrivelse beholdes, og hvert trykk på «Lagre» er ett angresteg.
- Geometri redigeres bare i en egen modus på valgt tiltaksdel: «Endre punkter» eller «Flytt». Begge avsluttes med «Ferdig» eller Esc, og endringene beholdes. Esc midt i et drag avbryter bare draget.
- «Endre punkter»: dra et punkt for å flytte det, dra på en kant for å sette inn et nytt. Klikk på et punkt merker det, og Delete fjerner det. En linje beholder minst to punkter og en flate minst tre.
- «Flytt»: dra i formen for å flytte hele tiltaksdelen. Et punkt har bare «Flytt», og kan feste seg. En linje eller flate flyttes uten å feste seg.
- Redigering for hånd krever omtrent målestokk 1:5000. Pekeren fester seg bare til andre tiltaksdeler. En endring som får kantene i en flate til å krysse, avvises med melding, og punktet går tilbake.
- Under redigering gjør klikk utenfor tiltaksdelen ingenting. Å velge en annen tiltaksdel i listen avslutter modusen.
- Sletting av en tiltaksdel krever ingen bekreftelse. Sletting av prosjekt og fjerning av eiendom beholder den.
- Angre og gjør om har knapper på kartet, og Ctrl+Z, Ctrl+Y og Ctrl+Shift+Z. I et tekstfelt gjelder tastene teksten. Under en ny tegning fjerner Ctrl+Z siste punkt.
- Angre virker i alle målestokker. Den berørte tiltaksdelen blir valgt, og kartet flyttes dit bare hvis den ligger utenfor utsnittet, uten å endre målestokk.
- En ny endring etter angre tømmer «gjør om». En slettet tiltaksdel som angres tilbake, får samme plass i listen.
- Feiler lagringen, viser kartet det som faktisk er lagret, med en feilmelding, og historikken står uendret.
- Historikken forsvinner ved omlasting, lukking av fanen og når man går til forsiden. Det varsles ikke, siden alt allerede er lagret.

### Avklaringer for trinn 8

- Beregnede mål regnes geodetisk i frontend og lagres ikke. Backend får sin egen beregning når analysen kommer.
- Linje viser lengde, flate viser grunnflate og omkrets, punkt viser ingen mål.
- Beregnede mål står som ren tekst under «Beregnet fra tegningen», merket «ikke oppmålt», med én desimal for lengder og hele m² for areal.
- Oppgitte mål er lengde, største høyde og grunnflate. Murfeltene er murtype og materiale, begge fritekst. Feltene er ikke faglig verifiserte krav.
- Alle feltene er valgfrie og finnes for alle geometrityper. Tom lengde, høyde, murtype og materiale merkes «Mangler». Tom grunnflate merkes ikke.
- Oppgitte tall er større enn null med maks to desimaler. Komma og punktum godtas, og de vises med komma uten overflødige nuller.
- Merknad er et internt notat, adskilt fra beskrivelsen.
- Oppgitte felter og merknad står i høyre kolonne under «Oppgitt av deg», i samme skjema som navn og beskrivelse. Ett «Lagre» er ett angresteg. Dialogen ved ny tegning er uendret.
- Ingenting fylles ut automatisk, og avvik mellom oppgitte og beregnede mål varsles ikke.
- Ulagrede felter merkes «Ikke lagret», og appen spør «Forkast endringene?» før man bytter tiltaksdel eller forlater siden.
- Geometrivisningen er sammenslått og skrivebeskyttet: geometritype, punkter (nord og øst i EPSG:25832, to desimaler, ikke oppmålt) og sidelengder.
- Sidelengder vises på kartet for tiltaksdelen som tegnes eller er valgt, og oppdateres under tegning og redigering.
- «Mål avstand» og «Mål areal» ligger i verktøylinjen og virker i alle målestokker. Pekeren fester seg bare til tiltaksdeler.
- Avstand viser sidelengder og total. Areal viser sidelengder, areal og omkrets.
- Én måling om gangen. Den lagres ikke og kan ikke angres. Den blir stående til Esc eller til en ny måling, tegning eller redigering starter. Klikk under måling velger ingenting.

### Oppgaver for trinn 8

| # | Oppgave | Blokkert av | Ferdig når |
|---|---|---|---|
| 8.1 | **Beregnede mål** | Ingen | Valgt linje viser lengde, og flate viser grunnflate og omkrets, beregnet geodetisk og merket «ikke oppmålt». Testet mot kjente verdier. |
| 8.2 | **Sidelengder i kartet** | 8.1 | Sidelengdene vises og oppdateres mens du tegner, redigerer eller har valgt en tiltaksdel. |
| 8.3 | **Geometrivisning** | 8.1 | Den sammenslåtte seksjonen viser geometritype, punkter og sidelengder. |
| 8.4 | **Måleverktøy** | 8.2 | Du kan måle avstand og areal uten at noe lagres. |
| 8.5 | **Oppgitte mål, murfelter og merknad** | Ingen | Feltene lagres, overlever omlasting, kan angres og merkes «Mangler», adskilt fra de beregnede. |
| 8.6 | **Vern av ulagrede felter** | 8.5 | «Ikke lagret» vises, og du får «Forkast endringene?» før du bytter tiltaksdel eller forlater siden. |

### Avklaringer for trinn 8b

Erstatter det trinn 8 sier om oppgitte felter, murfelter og «Mangler».

- Tiltakstypene er mur, garasje, tilbygg, pergola og balkong, uten «Annet». Mur er forhåndsvalgt for en ny tegning.
- Typen kan byttes i høyre kolonne. Den lagres med samme «Lagre» som resten og kan angres.
- Alle typer kan tegnes som punkt, linje eller flate. Sperrer kan komme senere.
- Navneforslaget er alltid «Mur n», og navnet endres ikke når typen byttes.
- «Oppgitt av deg» styres bare av geometritypen:

| Felt | Punkt | Linje | Flate |
|---|---|---|---|
| Lengde | | ja | |
| Grunnflate | | | ja |
| Største høyde | ja | ja | ja |
| Materiale | ja | ja | ja |
| Merknad | ja | ja | ja |

- Et felt som ikke vises for geometritypen, lagres ikke.
- Alle synlige felter unntatt merknad merkes «Mangler» når de er tomme.
- Murtype fjernes, og lagrede verdier slettes.

### Oppgaver for trinn 8b

| # | Oppgave | Blokkert av | Ferdig når |
|---|---|---|---|
| 8b.1 | **Tiltakstyper** | Ingen | De fem typene kan velges for en ny tegning og byttes senere, med lagring og angre. |
| 8b.2 | **Felter etter geometritype** | Ingen | Bare feltene i tabellen vises og lagres, og murtype er borte. |

### Avklaringer for trinn 9

- En eiendom er berørt når en tiltaksdel overlapper eller rører en av teigene, uten sikkerhetsavstand eller minste overlapp. Alle matrikkelenheter på en delt teig regnes med, også fester.
- Berørte eiendommer som ikke er i prosjektet, står i én samlet forslagsliste i venstre kolonne under eiendommene, med antall, uten avkorting og sortert etter gårds- og bruksnummer.
- Hver rad viser matrikkelnummer, adresse eller «Ingen adresse», tiltaksdelene som berører eiendommen, og «Legg til».
- Hover fremhever eiendommen i kartet, og klikk zoomer og viser eiendomsinfo.
- Listen oppdateres etter hver lagrede endring, også angre. Seksjonen skjules når det ikke er noe å foreslå.
- Et forslag kan ikke avvises, og appen fjerner aldri en eiendom selv.
- En kort linje sier at matrikkelgrensene kan være upresise.
- «Legg til» og «Legg til alle» har ingen bekreftelsesdialog. Kartet blir stående.
- «Legg til alle» legger til én og én. De som lykkes, blir stående, og resten får feilmelding.
- Prosjektet har fortsatt én kommune. En eiendom i en annen kommune vises uten «Legg til», og «Legg til alle» hopper over den. Har prosjektet ingen kommune og forslagene ligger i flere, skjules «Legg til alle». Støtte for flere kommuner kommer senere.
- En tiltaksdel merkes når en del av den ligger utenfor prosjektets lagrede teigkopier, både i listen og i høyre kolonne. Et prosjekt uten eiendommer får ikke varsel.
- Berørte eiendommer finnes med WFS-tjenesten Matrikkelen Eiendomskart Teig. Teigkopiene hentes fortsatt fra `eiendom/v1`.
- Svikter kilden, vises «Får ikke hentet berørte eiendommer» med «Prøv igjen», og et delvis svar sies tydelig fra om. Tegning og lagring virker som før.

### Oppgaver for trinn 9

| # | Oppgave | Blokkert av | Ferdig når |
|---|---|---|---|
| 9.1 | **Varsel utenfor eiendommene** | Ingen | En tiltaksdel som går utenfor de lagrede teigkopiene, merkes i listen og i høyre kolonne. Merket oppdateres når tegningen eller eiendommene endres, og vises ikke i et prosjekt uten eiendommer. |
| 9.2 | **Forslagsliste** | Ingen | En kabel over flere eiendommer foreslår alle, med adresse og tiltaksdeler, og hver kan legges til. Listen oppdateres etter endringer og angre. Forbehold, annen kommune, feil og delvis svar vises riktig. |
| 9.3 | **Forslag i kartet** | 9.2 | Hover fremhever eiendommen, og klikk zoomer og viser eiendomsinfo med nøyaktighetsklasse. |
| 9.4 | **Legg til alle** | 9.2 | Alle forslag i prosjektets kommune legges til med ett klikk. Det som feiler, blir stående med melding, og knappen er skjult når et tomt prosjekt har forslag i flere kommuner. |

### Avklaringer for trinn 10

**Tilgang**

- DiBKs plantjenester (NAP WMS) er begrenset til parter i Norge digitalt, og vi er ikke part. Vi bruker dem likevel nå, tar risikoen og endrer senere om DiBK sier nei. Det gjelder også forslagstjenestene. Det ble ikke funnet noen åpen distribusjon av plandataene.
- Kilden oppgis som «Kilde: Direktoratet for byggkvalitet og kommunene».

**Kartlag**

- Fem lag med av og på, nedenfra og opp: kommuneplan, reguleringsplan, eiendomsgrenser, prosjektets eiendommer og tiltaksdeler. Bakgrunnskartet kan ikke slås av. Forhåndsvisning og fremheving vises uansett.
- Sammenleggbar seksjon nederst i venstre kolonne, lukket fra start.
- Planlagene er av og de andre på fra start. Valgene lagres ikke i nettleseren, kan ikke angres og går tilbake til utgangsstillingen når man forlater prosjektet eller laster siden på nytt.
- Er tiltaksdelene skjult, slås laget på igjen når man starter en tegning eller velger en tiltaksdel i listen.
- Klikk på en eiendom i kartet virker selv om eiendomsgrensene er skjult.

**Planlagene**

- Reguleringsplan er vertikalnivå 2 og bebyggelsesplaner. Kommuneplan er kommuneplan og kommunedelplan, med kommunedelplanen øverst. Ingen brytere for underlag.
- Fast dekkevne på 60 %, uten glidebryter.
- Hvert planlag har tegnforklaring i et eget rullbart vindu, 192 piksler høyt, med bildet i full størrelse.
- Tegnforklaringen er DiBKs bilde (`GetLegendGraphic`; tjenesten gir den ikke som data) og viser bare det som finnes i kartutsnittet, på alle zoomnivåer.
- Kommunedelplan og bebyggelsesplan hentes for seg og står øverst, med overskrift. En del uten treff utelates, og uten treff i noen står «Ingen tegnforklaring for dette kartutsnittet».
- Tegnforklaringen hentes på nytt når kartet har flyttet seg, og den gamle står til den nye er klar. Svikter hentingen, vises bare feilmeldingen, og neste kartbevegelse prøver på nytt.
- Bare visning. Et klikk gir ingen planinfo; oppslag i plandata hører til milepæl 2.
- Svikter kilden, sier raden for laget «Får ikke hentet reguleringsplan» eller «Får ikke hentet kommuneplan».
- Seksjonen sier fast at tomt kart ikke betyr at det ikke finnes en plan, at andre vertikalnivåer ikke vises, og at planforslag ikke vises, så kommunen bør spørres.

**Planforslag**

- Planforslag vises ikke i kartet.
- Appen sjekker prosjektets eiendommer og tiltaksdeler mot forslagstjenestene for regulerings- og kommuneplan, med samme avgrensning som planlagene. Gruppen «Planer utenfor utvalget» utelates.
- Funn står i en egen seksjon «Planforslag» i venstre kolonne over kartlagene, skjult når ingenting er funnet. Hver rad viser plannavn, plan-ID, regulerings- eller kommuneplan og planstatus i klartekst, uten lenker.
- Sjekken tar prøver i punkter og kan bomme på små planområder, så appen sier aldri at det ikke finnes planforslag.
- Et prosjekt uten eiendommer og tiltaksdeler får bare den faste merknaden.
- Sjekken kjøres på nytt etter hver lagrede endring, og svaret lagres ikke. Svikter kilden, vises «Får ikke sjekket planforslag» med «Prøv igjen», og et delvis svar sies tydelig fra om.

### Oppgaver for trinn 10

| # | Oppgave | Blokkert av | Ferdig når |
|---|---|---|---|
| 10.1 | **Kartlagseksjonen** | Ingen | Eiendomsgrenser, prosjektets eiendommer og tiltaksdeler kan slås av og på i en sammenleggbar seksjon. Skjulte tiltaksdeler kommer tilbake ved tegning og valg, klikk på eiendom virker uansett, og valgene nullstilles når man forlater prosjektet. |
| 10.2 | **Reguleringsplan og kommuneplan** | 10.1 | Planlagene kan slås på, har 60 % dekkevne, riktig rekkefølge, tegnforklaring, kildehenvisning, feilmelding og faste merknader. Testene viser riktig tjeneste, lag og koordinatsystem, og et kjent sted på Askøy er sammenlignet for hånd med kommunens planinnsyn. |
| 10.3 | **Varsel om planforslag** | Ingen | Et prosjekt på Askøy viser planforslagene som er funnet for eiendommene og tiltaksdelene, oppdatert etter endringer. Feil og delvis svar vises riktig, og et tomt prosjekt får ingen seksjon. |

### Avklaringer for trinn 11

**Analyser tiltak**

- Knappen står fast nederst i høyre kolonne og er alltid aktiv, også i et prosjekt uten tiltaksdeler.
- Et klikk viser «Analyse er ikke tilgjengelig ennå. Ingenting i prosjektet er kontrollert.» over knappen. Meldingen står til man forlater prosjektet, lagres ikke og sendes ikke til backend.

**Feilmeldinger**

- Bakgrunnskartet og eiendomsgrensene får en felles feilstripe øverst i kartet: «Får ikke hentet bakgrunnskartet» og/eller «Får ikke hentet eiendomsgrenser».
- Eiendomsgrensene får i tillegg meldingen i raden for laget, som planlagene.
- Stripen forsvinner når bildene kommer igjen, og neste kartbevegelse prøver på nytt. For bakgrunnskartet hentes bare flisene som feilet, og stripen står til alle er hentet.
- Et skjult lag gir ingen feilmelding, heller ikke eiendomsgrensene når kartet er zoomet så langt ut at de ikke vises.
- De andre kildene har allerede feilmelding.

### Oppgaver for trinn 11

| # | Oppgave | Blokkert av | Ferdig når |
|---|---|---|---|
| 11.1 | **Analyser tiltak** | Ingen | Knappen viser meldingen i alle prosjekter, også uten tiltaksdeler, og meldingen forsvinner når man forlater prosjektet. |
| 11.2 | **Feilstripe i kartet** | Ingen | Bakgrunnskart og eiendomsgrenser som svikter, gir stripe øverst i kartet, og eiendomsgrensene også melding i raden for laget. Stripen forsvinner når kilden svarer igjen, og et skjult lag gir ingen melding. |

### Risikoer

- **Eiendomsgrenser:** Matrikkelgrenser har varierende nøyaktighet. Appen må ikke fremstille dem som juridisk dokumenterte.
- **Offentlige tjenester:** De kan være trege eller nede. Lagrede teigkopier gjør at prosjekter kan åpnes likevel.

## Senere

Rekkefølgen er et forslag og planlegges på nytt før hver milepæl.

| Milepæl | Innhold |
|---|---|
| 2 | **Geografisk analyse**: overlapp og avstander mot arealformål, hensynssoner, byggegrenser og fareområder |
| 3 | **Plandokumenter**: opplasting av PDF per plan, Qdrant, søk med sitat og sidetall |
| 4 | **AI-assistent**: oppfølgingsspørsmål og oppdaterte vurderinger |
| 5 | **Arbeidsliste og rapport** |
| 6 | **Typespesifikke felter og flere kommuner** |

### Avklaringer for milepæl 2

Planlagt etter milepæl 1. Trinnene står i tabellen til slutt.

**Omfang**

- Første skive: naturfarer (skred, flom, kvikkleire), radon, sjø, nabogrense og plansjekker. Vassdrag, veg, kulturminner, forurenset grunn, naturmangfold, jord, høyspent og bygninger kommer i en senere skive.
- Plansjekkene (arealformål, hensynssoner, byggegrenser) bruker DiBKs plantjenester (NAP WMS) som i trinn 10, med samme risiko. Du har fått beskjed om at DiBK ikke gir tillatelse. Er MVP-en vellykket, spør vi kommunene (Askøy først) om tilgang, og planlagene og forslagsvarselet byttes ut før andre tar appen i bruk.

**Funn**

- Et funn fastslår bare hva som er målt, for eksempel «Mur 1 ligger innenfor aktsomhetsområde for jordskred» eller «2,3 m til nabogrensen». Ingen nivåer som «kan kreve tillatelse», og ingen tolkning. Merkelappen er «verifisert faktum» for overlapp og avstand mot kildens geometri. «Automatisk regelkontroll» kommer først når et krav med terskel er avklart.
- Hvert funn har kilde og hentedato. Funn gjelder tiltaksdeler, og berørte eiendommer er tilleggsopplysning. Er en tiltaksdel utenfor prosjektets eiendommer, vises den eksisterende advarselen, og analysen kjører likevel.
- Punkt og linje sjekkes som den geometrien de er, uten buffer.
- Sjø er avstand til Kartverkets kystlinje. Funnet sier bare «X m til sjø», og om 100-metersbeltet gjelder, vurderes ikke.
- «Funn» brukes om analyseresultater og «treff» om søketreff.

**Plansjekker**

- DiBKs tjeneste gir bare GetFeatureInfo (hva ligger i et punkt), ikke geometri. Plansjekkene bruker prøvepunkter inne i og langs tiltaksdelen, som planforslagsvarselet.
- Et funn som «Mur 1 ligger i arealformål Boligbebyggelse» er verifisert faktum. «Ingen funn» sier aldri at det ikke finnes noe, men at ingenting ble funnet i prøvene, og får merkelappen «ikke kontrollert fullt ut».
- Avstand til byggegrense tas ikke med i første skive, fordi linjegeometrien ikke er tilgjengelig.

**Kilder**

- Foreløpig forslag: NVE for skred, flom og kvikkleire, NGU for radon og Kartverkets kystlinje for sjø. Hver oppgave begynner med å teste at tjenesten svarer for Askøy og at koordinatsystemet er riktig, og det står i «ferdig når».

**Visning**

- Funnene står som liste i høyre kolonne, gruppert per tiltaksdel, med merkelapp, kilde og hentedato. Et klikk velger tiltaksdelen. Kildens geometri tegnes ikke i kartet i første skive.
- Meldingen «Analyse er ikke tilgjengelig ennå» fra trinn 11 går bort. En utdatert analyse vises med «Utdatert».
- Ingen rapport, eksport eller utskrift før milepæl 5. Funnene lagres strukturert (tiltaksdel, merkelapp, kilde, hentedato, rå verdi) så milepæl 4 og 5 kan bruke dem.

**Kjøring og lagring**

- Ett kall fra «Analyser tiltak» kjører alle sjekkene parallelt i backend, med tidsgrense per kilde. Hver sjekk får status ok, feil eller ikke kontrollert, så en kilde som er nede stopper ikke resten. Ingen kø eller bakgrunnsjobb.
- Siste analyse lagres per prosjekt med kilde og hentedato per funn, og merkes «Utdatert» når tiltaksdeler eller eiendommer endres. Eldre analyser lagres ikke.

### Trinn i milepæl 2

| # | Trinn | Ferdig når |
|---|---|---|
| 12 | **Analysemotor og nabogrense**: «Analyser tiltak» kjører sjekkene parallelt, funnliste per tiltaksdel, lagring, «Utdatert», og nabogrense som første sjekk (bruker teigkopiene) | Funn vises og lagres, overlever omstart, merkes «Utdatert» etter endringer, og en kilde som er nede gir «ikke kontrollert» uten å stoppe resten |
| 13 | **Naturfarer**: skred, flom og kvikkleire fra NVE | Kjente steder på Askøy gir riktig funn, sammenlignet for hånd med kildens eget kart |
| 14 | **Radon og sjø** | Samme som trinn 13, og avstand til sjø er sammenlignet med målt avstand i kartet |
| 15 | **Plansjekker**: arealformål, hensynssoner og bestemmelsesområder fra DiBK | Et kjent sted på Askøy gir riktig arealformål, og «ingen funn» er merket «ikke kontrollert fullt ut» |
| 16 | **Neste skive**: vassdrag, veg, kulturminner, forurenset grunn, naturmangfold, jord, høyspent og bygninger | Planlegges på nytt når trinn 12–15 er ferdige |

### Oppgaver for trinn 12

| # | Oppgave | Blokkert av | Ferdig når |
|---|---|---|---|
| 12.1 | **Analyse med nabogrense** | Ingen | «Analyser tiltak» kjører sjekkene parallelt i backend, med tidsgrense per sjekk og status ok, feil eller ikke kontrollert. Nabogrense måler avstand fra hver tiltaksdel til kanten av teigkopiene den berører, eller sier at den ligger utenfor, med kildens nøyaktighetsklasse i klartekst. Funnene står i høyre kolonne per tiltaksdel med merkelapp, kilde og hentedato, og et klikk velger tiltaksdelen. Meldingen fra trinn 11 er borte. Resultatet lagres ikke. Testet automatisk. |
| 12.2 | **Lagre siste analyse** | 12.1 | Siste analyse lagres per prosjekt med funnene strukturert (tiltaksdel, merkelapp, kilde, hentedato, rå verdi), vises når prosjektet åpnes igjen og overskrives av neste. Eldre analyser lagres ikke. |
| 12.3 | **«Utdatert» etter endringer** | 12.2 | En lagret analyse vises med «Utdatert» når tiltaksdeler eller prosjektets eiendommer er endret, lagt til eller slettet siden. En ny analyse fjerner merkingen. |
| 12.4 | **Feil, delvise svar og tomme prosjekter** | 12.1 | En sjekk som feiler eller går ut på tid, vises som «ikke kontrollert» med årsak uten å stoppe resten. Prosjekt uten tiltaksdeler eller teigkopi gir en tydelig melding. En tiltaksdel utenfor prosjektets eiendommer analyseres likevel, med den eksisterende advarselen. Testet automatisk og prøvd for hånd ved å gjøre en kilde utilgjengelig. |

### Ønsker for analysen (milepæl 2)

- «Analyser tiltak» gjelder hele prosjektet og sjekker alle tiltaksdelene mot kartlag som skred, radon og sjø.
- Resultatet er en rapport der hvert funn tydelig viser hvilken tiltaksdel det gjelder, for eksempel at en tiltaksdel ligger i et aktsomhetsområde for jordskred.
- Rapporten skal senere brukes av en AI-agent som skriver byggesøknaden.
- Sjekkene i `byggesok-old` (`Services/Sjekker`, `docs/sjekker-apne-punkter.md`) er utgangspunktet.

Alle funn skal merkes som **verifisert faktum**, **automatisk regelkontroll**, **AI-vurdering** eller **ikke kontrollert**, med kilde og hentedato.

### Agenter (forslag)

Bygges i .NET. Kommunen er et valg agentene får med seg, se [ADR 0002](adr/0002-en-agentimplementasjon-for-alle-kommuner.md).

| Rolle | Oppgave | Når |
|---|---|---|
| Planagent | Svarer fra kommunens dokumenter og pbl, TEK17, SAK10, med sitat | Milepæl 3 |
| Avklaringsagent | Finner manglende opplysninger og stiller spørsmål | Milepæl 4 |
| Verifiseringsagent | Kontrollerer at påstander har dekning i kilden | Milepæl 4 |
| Søknadsagent | Utkast til byggesøknad | Etter milepæl 5 |
| Nabovarselagent | Utkast til nabovarsel | Etter milepæl 5 |

AI tolker og forklarer. Den lager ikke geografiske eller juridiske fakta.

## Åpne spørsmål til senere

- Har vi lov til å bruke DiBKs plantjenester uten å være part i Norge digitalt, og hvordan får milepæl 2 tilgang til planenes geometri og egenskaper? Må avklares med DiBK før andre tar appen i bruk.
- Hvordan få lovlig tilgang til Askøys plandokumenter automatisk (Norkart eller kommunen)? Ingen skraping.
- Hvilke krav og grenseverdier gjelder for mur? Må komme fra deg eller en fagperson. Se `docs/sjekker-apne-punkter.md` i `byggesok-old`.
- Hvilken språkmodell og leverandør skal agentene bruke?
- Hvordan skal appen driftes, og trengs innlogging?
