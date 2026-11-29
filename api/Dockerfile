FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY src/FociKassza.Api/FociKassza.Api.csproj src/FociKassza.Api/
RUN dotnet restore src/FociKassza.Api/FociKassza.Api.csproj
COPY src/ src/
RUN dotnet publish src/FociKassza.Api/FociKassza.Api.csproj -c Release -o /app --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /app .
# Railway sets PORT; Program.cs listens on it.
ENV PORT=8080
EXPOSE 8080
ENTRYPOINT ["dotnet", "FociKassza.Api.dll"]
