# Byggesøk

Fagverktøy for ansvarlig søker i norske byggesaker: kartlegging og forberedelse frem mot nabovarsel og byggesøknad.

## Language

**Prosjekt**:
Ett arbeid for ansvarlig søker, som samler eiendommer og tiltaksdeler. Hører til én kommune, bestemt av den første eiendommen.
_Avoid_: Sak, søknad

**Eiendom**:
En matrikkelenhet, angitt med kommunenummer, gårdsnummer, bruksnummer og eventuelt festenummer. En festegrunn er en egen eiendom, adskilt fra grunneiendommen. En eiendom kan ha ingen, én eller flere adresser. Et prosjekt kan berøre flere.
_Avoid_: Tomt

**Berørt eiendom**:
En eiendom der en tiltaksdel overlapper eller rører en av teigene. Naboer og gjenboere som tiltaksdelen ikke rører, er ikke berørte eiendommer. Kan være i prosjektet eller ikke.
_Avoid_: Nabo

**Teig**:
Et sammenhengende areal som hører til en eiendom. En eiendom kan bestå av flere teiger.

**Teigkopi**:
En teig slik kilden viste den da den ble hentet, lagret i prosjektet. Ikke juridisk dokumentasjon av grensene.

**Tiltaksdel**:
Én planlagt ting tegnet på kartet, med egen tiltakstype, navn og geometri.
_Avoid_: Objekt, figur, element, tiltak (om en enkelt strek)

**Tiltak**:
Alle tiltaksdelene i et prosjekt sett under ett, altså det som til slutt søkes om.
_Avoid_: Tiltak om én enkelt tiltaksdel

**Tiltakstype**:
Hva slags ting en tiltaksdel er: mur, garasje, tilbygg, pergola eller balkong. Sier ingenting om hvordan den er tegnet; alle typer kan være punkt, linje eller flate.

**Beskrivelse**:
Brukerens tekst om hva en tiltaksdel er planlagt å bli. Kan senere inngå i søknad og nabovarsel.

**Merknad**:
Ansvarlig søkers interne notat om en tiltaksdel. Går aldri ut av appen.

**Oppgitt mål**:
Et mål, for eksempel lengde, grunnflate eller største høyde, som brukeren selv har skrevet inn for en tiltaksdel.

**Beregnet mål**:
Lengde, areal eller omkrets utledet fra geometrien til en tiltaksdel. Bygger på tegningen, ikke på oppmåling. Aldri det samme som et oppgitt mål eller juridisk beregnet BYA.

**Grunnflate**:
Arealet en tiltaksdel dekker sett ovenfra. Ikke veggflaten, og ikke BYA.

**Måling**:
En midlertidig avstand eller et midlertidig areal brukeren måler i kartet. Ikke en tiltaksdel.
_Avoid_: Måling om oppmåling i terrenget

**Kartlag**:
En del av kartbildet som brukeren kan slå av og på. Å slå av et kartlag skjuler bare visningen og endrer ingenting i prosjektet.

**Reguleringsplan**:
Vedtatt detaljert arealplan for et avgrenset område, medregnet eldre bebyggelsesplaner.

**Kommuneplan**:
Kommunens vedtatte overordnede arealplan: kommuneplanens arealdel og kommunedelplaner.

**Planforslag**:
En reguleringsplan eller kommuneplan som er foreslått, men ikke vedtatt. Aldri det samme som en gjeldende plan.

**Analyse**:
Det «Analyser tiltak» gjør: kontrollerer alle tiltaksdelene i et prosjekt mot kartkilder og samler resultatet som funn. Startes bare av brukeren, aldri automatisk.

**Funn**:
Et resultat av analysen om én tiltaksdel, for eksempel overlapp med et område eller en avstand. Fastslår hva som er målt mot kilden, uten tolkning, og har kilde og hentedato. Aldri det samme som et søketreff.
_Avoid_: Treff (brukes om søk), avvik, konflikt
