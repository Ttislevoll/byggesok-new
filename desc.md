Jeg ønsker å utvikle en profesjonell, applikasjon som effektiviserer arbeidet til en ansvarlig søker i norske byggesaker.

Programmet skal gjøre det mulig å søke opp en eiendom, tegne inn et planlagt byggetiltak direkte på kartet og gjennomføre automatiserte kontroller mot gjeldende arealplaner, byggegrenser, hensynssoner, fareområder og annet relevant offentlig kartgrunnlag.

Programmet skal etter hvert også kunne lese og analysere planbestemmelser og relevant regelverk, samt bruke AI til å identifisere hvilke avklaringer, dispensasjoner og dokumentasjonskrav som må håndteres før nabovarsel og byggesøknad.

Det overordnede målet er å utvikle et faglig pålitelig arbeidsverktøy som automatiserer mest mulig av kartleggingsarbeidet til ansvarlig søker.

Det er viktig at programmet bygger på dokumenterte geografiske data og regelverk. AI skal brukes til tolkning, forklaring og faglig støtte, ikke til å finne på geografiske eller juridiske fakta.

Vi starter med Askøy kommune, men appen skal etterhvert utvides for å støtte flere kommuner.


Programmet skal på sikt fungere slik:
1. Brukeren oppretter et prosjekt.
2. Brukeren søker opp en eiendom via adresse eller gårds- og bruksnummer.
3. Programmet viser eiendommen på et interaktivt kart.
4. Brukeren velger tiltakstype og beskriver det planlagte tiltaket.
5. Brukeren tegner inn tiltaket direkte på kartet, enten som linje eller som et polygon.
6. Brukeren trykker på «Analyser tiltak».
7. Programmet undersøker relevante kartlag, planbestemmelser og regelverkskrav for valgt kommune(Askøy i førsteomgang)
8. Programmet presenterer identifiserte konflikter, relevante hensyn og manglende opplysninger.
9. En interaktiv AI-assistent stiller nødvendige oppfølgingsspørsmål.
10. Programmet oppdaterer vurderingene basert på svarene.
11. Programmet lager en strukturert arbeidsliste frem mot nabovarsel og byggesøknad.
12. Brukeren kan lagre prosjektet, endre tiltaket, kjøre nye analyser og eksportere rapporter.

Analysen skal ikke starte automatisk når eiendommen åpnes eller tiltaket tegnes. Den skal starte når brukeren aktivt velger «Analyser tiltak».

Programmet skal i første omgang fungere for å lage en mur, men skal på sikt håndtere følgende tiltak:
- Nye boliger og fritidsboliger.
- Tilbygg og påbygg.
- Garasjer og andre mindre bygninger.
- Bruksendringer.
- Fradeling av eiendom.
- Terrenginngrep, støttemurer og adkomstveier.

Tiltakstypene skal kunne ha ulike opplysninger, geometrityper og kontrollregler.

Systemet skal også kunne håndtere flere tiltak i samme prosjekt, eksempelvis bolig, garasje og adkomstvei.


Første milepæl er å bygge en faktisk fungerende webapp med kartvisning, eiendomssøk, tegneverktøy, arealberegning og prosjektlagring.

Utvikle en moderne, interaktiv kartløsning.
Krav:
- Brukeren skal kunne navigere, panorere og zoome.
- Programmet skal ha et egnet bakgrunnskart.
- Det skal legges til rette for ortofoto som alternativt bakgrunnskart.
- Kartlag skal kunne aktiveres og deaktiveres.
- Programmet skal være tilpasset store PC-skjermer.
Bruk OpenLayers som kartbibliotek.
Programmet skal kunne søke opp faktiske eiendommer.

Prioriter:
- Søk på adresse.
- Søk på gårds- og bruksnummer.
- Visning av søkeresultater.
- Automatisk navigasjon og zoom til valgt eiendom.
- Visning av tilgjengelig eiendomsinformasjon.
- Visning av eiendomsgrenser der en egnet datakilde er tilgjengelig.

Undersøk offisielle API-er fra Kartverket, kommunene og andre relevante offentlige tjenester.
Bruk reelle data, ikke oppdiktede eiendommer eller adresser.
I repoet "byggesok-old" er det laget en tidlig demo av løsningen (Ikke 100% fungerende). Her kan man finne en liste over APIer som ble brukt for å hente ulik kartdata fra mange ulike kartlag.

Brukeren skal kunne tegne tiltak direkte på kartet med musen.
Implementer:
- Tegning av polygoner.
- Tegning av linjer.
- Plassering av punkter.
- Redigering av inntegnede objekter.
- Flytting av objekter.
- Sletting av objekter.
- Angre/gjør om, så langt det lar seg gjennomføre pålitelig.
- Automatisk beregning av polygonareal i m².
- Beregning av linjelengder i meter.
- Visning av objektets geometri og egenskaper.
Tegneverktøyet skal være brukervennlig og egnet til inntegning av boliger, garasjer, tilbygg, veier, støttemurer og andre byggesakstiltak.

Alle geografiske objekter skal lagres med koordinater og riktig geometritype.
Tegningene skal kunne endres og analyseres på nytt senere.
Det skal være mulig å tegne flere objekter innenfor samme prosjekt.
Når brukeren oppretter et objekt, skal det kunne registreres:
- Tiltakstype.
- Navn/beskrivelse.
- Areal eller lengde beregnet fra geometrien.
- Eventuelle manuelt oppgitte mål.
- Tilleggsinformasjon.
- Tilknyttet prosjekt.

Ikke forveksle geometrisk grunnflate med juridisk beregnet BYA. Dette er forskjellige størrelser som vi skal kunne håndtere senere.

Programmet skal kunne:
- Opprette nytt prosjekt.
- Gi prosjektet et navn.
- Knytte prosjektet til en eiendom (Fremtidige prosjekter kan berøre flere eiendommer)
- Lagre inntegnede objekter.
- Åpne tidligere lagrede prosjekter.
- Redigere eksisterende prosjekter.
- Lagre geografiske objekter uten tap av koordinatpresisjon.

Lagringen skal skje gjennom en strukturert datamodell som kan videreutvikles med analyser, rapporter og AI-funksjonalitet.

Den fremtidige løsningen skal bruke AI for å hente inn relevante filer for valgt kommune.
Planen er at vi lager én agent pr kommune, som har lagret alle filer fra arealplaner.com som en vector database for RAG.
Dette kan også finnes en tidlig test av i "byggesok-old/rag-agents". Tanken er at denne agenten kan bli brukt for analyse, ved å søke gjennom dokumenter for kommunen.

Viktige punkter som må hentes kommunen:
- Eiendomsgrenser.
- Matrikkel- og adresseinformasjon.
- Reguleringsplaner.
- Kommuneplanens arealdel.
- Arealformål.
- Hensynssoner.
- Juridiske linjer og byggegrenser.




Dette er et fagprogram for byggesaker. Geografisk nøyaktighet er derfor viktig.
Bruk EUREF89 UTM sone 32 (EPSG:25832) som egnet arbeidskoordinatsystem for geografiske beregninger i Bergen og Askøy.
Sørg for riktig transformasjon når karttjenester eller GeoJSON benytter andre koordinatsystemer.
Arealer og avstander skal beregnes korrekt.
Programmet skal senere kunne håndtere usikkerhet i kartgrunnlaget og skille mellom målte avstander og juridisk dokumenterte grenser.
Ikke presenter en avstandsberegning som mer nøyaktig enn datagrunnlaget tillater.



Jeg ønsker følgende teknologier som utgangspunkt:
Frontend
- React.
- TypeScript.
- OpenLayers.
- Moderne og ryddig brukergrensesnitt.
Backend
- c# dotnet 10.
Database
- PostgreSQL.
- PostGIS for geografiske data og fremtidige analyser.
Kartintegrasjoner
- Relevante REST-API-er.
- WMS.
- WFS.
- OGC API Features.
- ArcGIS REST der det er relevant.
AI
- Qdrant db
- Ulike agenter pr kommune (Askøy først)
- Etter behov, så skal applikasjonen kunne kommmunisere med kommuneagent, for å gjøre verifiseringer før byggesøknad skrives.
- Kan også utvide til verifiserings-agenter, byggesøknad-skrive-agent, nabovarsel-agent osv. Trenger forslag og planlegging for dette.

- API-nøkler skal aldri eksponeres i frontend.
Bruk en modulær arkitektur som gjør det mulig å videreutvikle kartmodulen uten omfattende omskriving.

Opprett en tydelig prosjektstruktur med separate moduler for kartvisning, tegneverktøy, eiendomssøk, karttjenester, database og prosjektadministrasjon.

Prioriter forståelig, vedlikeholdbar kode fremfor unødvendig kompliserte løsninger.
Lag et profesjonelt brukergrensesnitt på norsk.

Jeg ønsker omtrent følgende oppbygging:
Venstre side
- Prosjektinformasjon.
- Eiendomssøk.
- Valg av tiltakstype.
- Informasjon om inntegnede objekter.
- Tilgjengelige kartlag.
Midten
- Stort interaktivt kart.
- Tegneverktøy.
- Zoom og kartnavigasjon.
- Areal- og avstandsmåling.
Høyre side
- Informasjon om valgt objekt.
- Geometriske egenskaper.
- Redigering av objektdata.
- Område for fremtidige analyseresultater.


Det skal være en synlig knapp med teksten «Analyser tiltak», som trigger videre sjekker (sjekk byggesok-old/byggesok/Services/SjekkService.cs for inspirasjon).



Bruk et moderne, ryddig og funksjonelt design. Prioriter god arbeidsflyt fremfor unødvendige visuelle effekter.
Programmet skal etter hvert kunne utføre en omfattende byggesaksanalyse.


Derfor må første versjon legge grunnlaget for følgende:
Geografisk analysemotor
Programmet skal senere kunne beregne overlapp mellom tiltak og kartlag, avstander til byggegrenser, berøring med hensynssoner og andre geografiske forhold.
Plan- og regelmotor
Programmet skal senere kunne lese og vurdere relevante planbestemmelser og regelverkskrav.
Interaktiv AI-assistent
Programmet skal senere kunne identifisere manglende opplysninger og stille brukeren oppfølgingsspørsmål. Svarene skal inngå i en oppdatert analyse.
Arbeidsliste
Programmet skal senere kunne identifisere oppgaver, avklaringer og dokumentasjonsbehov frem mot nabovarsel og byggesøknad.
Analyserapport
Programmet skal senere kunne produsere en strukturert rapport med funn, vurderinger, kilder, forbehold og arbeidsoppgaver.
Det skal være tydelig forskjell mellom verifiserte fakta, automatiske regelkontroller, AI-vurderinger og forhold som ikke er kontrollert.
