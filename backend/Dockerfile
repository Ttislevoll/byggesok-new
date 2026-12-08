# API image: published app + EF Core migration bundle (run as a one-off before the API starts).
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY dotnet-tools.json ./
RUN dotnet tool restore
COPY Byggesok.Api/Byggesok.Api.csproj Byggesok.Api/
RUN dotnet restore Byggesok.Api/Byggesok.Api.csproj
COPY Byggesok.Api/ Byggesok.Api/
RUN dotnet publish Byggesok.Api/Byggesok.Api.csproj -c Release -o /app --no-restore \
 && dotnet ef migrations bundle --project Byggesok.Api/Byggesok.Api.csproj -o /app/efbundle

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /app .
USER app
ENV ASPNETCORE_HTTP_PORTS=8080
EXPOSE 8080
ENTRYPOINT ["dotnet", "Byggesok.Api.dll"]
