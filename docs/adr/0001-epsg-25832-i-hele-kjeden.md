# EPSG:25832 i kart og lagring, geodetisk beregning av mål

Appen er et fagverktøy der geografisk nøyaktighet teller, og den skal virke i hele Norge. Kartet (OpenLayers) og lagringen (PostGIS) bruker EUREF89 UTM sone 32 (EPSG:25832) for hele landet, slik at tegnede koordinater aldri transformeres frem og tilbake. Lengder og areal beregnes geodetisk på ellipsoiden, ikke i planet, fordi UTM 32 langt fra sonen gir merkbare avvik (rundt 0,8 % på lengde og 1,5 % på areal i Vardø). Kilder og bakgrunnskart i andre koordinatsystemer transformeres ved grensen mot oss.

## Considered Options

- **UTM-sone per prosjekt (32, 33 eller 35)**: gode kart og mål overalt, men kart, lagring og analyse må håndtere tre systemer.
- **Beregne i UTM 32**: enklest, men avviket er for stort i nord og øst.
- **Kart i EPSG:3857, lagring i 25832**: enklere bakgrunnskart, men geometrien transformeres ved hver visning og lagring.
- **Leaflet**: krever tillegg for både projeksjon og tegneverktøy.

## Consequences

Kartets nordretning er skjev langt fra sonen, rundt 20° i Vardø. Geometrien må transformeres til geografiske koordinater når mål beregnes, men lagres ikke slik.
