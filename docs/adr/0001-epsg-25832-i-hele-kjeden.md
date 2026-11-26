# EPSG:25832 i kart, lagring og beregning

Appen er et fagverktøy der geografisk nøyaktighet teller. Kartet (OpenLayers), lagringen (PostGIS) og beregningene bruker derfor EUREF89 UTM sone 32 (EPSG:25832), slik at tegnede koordinater aldri transformeres frem og tilbake. Kilder og bakgrunnskart i andre koordinatsystemer transformeres ved grensen mot oss.

## Considered Options

- **Kart i EPSG:3857, lagring i 25832**: enklere bakgrunnskart, men geometrien transformeres ved hver visning og lagring.
- **Leaflet**: krever tillegg for både projeksjon og tegneverktøy.

## Consequences

Kommuner utenfor sonens naturlige område må vurderes når appen utvides. Areal og lengde i UTM avviker svakt fra mål på bakken.
