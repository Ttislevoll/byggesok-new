# Byggesøk

Fagverktøy for ansvarlig søker. Se [planen](docs/plan.md) og [begrepene](GLOSSARY.md).

## Krav

- .NET 10 SDK og Node 24
- PostgreSQL 16 med PostGIS (`sudo apt install postgresql-16-postgis-3`)

## Databaser

```sh
createdb byggesok
createdb byggesok_test
```

Brukeren din må ha lov til å opprette utvidelsen `postgis` (superbruker).

Backend kobler til over lokal socket uten passord. Trenger du noe annet, legg
tilkoblingsstrengen utenfor git:

```sh
cd backend
dotnet user-secrets set ConnectionStrings:Byggesok "Host=…" --project Byggesok.Api
```

Kommunen appen er satt opp for, står under `Kommune` i
`backend/Byggesok.Api/appsettings.json`.

Testene bruker `byggesok_test`. Overstyr med miljøvariabelen `BYGGESOK_TESTDB`.

## Kjøre

```sh
cd backend
dotnet tool restore
dotnet ef database update --project Byggesok.Api
dotnet run --project Byggesok.Api      # http://localhost:5080
```

```sh
cd frontend
npm install
npm run dev                            # http://localhost:5174
```

## Teste

```sh
(cd backend && dotnet test)
(cd frontend && npm test && npm run build && npm run lint)
```
