# syntax=docker/dockerfile:1

FROM mirror.gcr.io/library/node:22.23.5-alpine AS client
WORKDIR /repo/src/ClientApp
COPY src/ClientApp/package.json src/ClientApp/package-lock.json ./
RUN npm ci
COPY src/ClientApp/ ./
ARG BUILD_VERSION=local
COPY build-version /repo/build-version
RUN BUILD_VERSION="$BUILD_VERSION" SOURCE_MAPS_DIR=/source-maps npm run build:release

FROM scratch AS source-maps
COPY --from=client /source-maps/assets /

FROM mcr.microsoft.com/dotnet/sdk:10.0.404 AS backend
ARG TARGETARCH
WORKDIR /repo
COPY global.json Directory.Build.props Directory.Packages.props .editorconfig BannedSymbols.txt ./
COPY .config/dotnet-tools.json .config/
COPY analyzers/AmberRow.Analyzers/AmberRow.Analyzers.csproj analyzers/AmberRow.Analyzers/
COPY src/AmberRow.Domain/AmberRow.Domain.csproj src/AmberRow.Domain/
COPY src/AmberRow.Application/AmberRow.Application.csproj src/AmberRow.Application/
COPY src/AmberRow.Infrastructure/AmberRow.Infrastructure.csproj src/AmberRow.Infrastructure/
COPY src/AmberRow.Api/AmberRow.Api.csproj src/AmberRow.Api/
RUN dotnet restore src/AmberRow.Api/AmberRow.Api.csproj -a $TARGETARCH && dotnet tool restore
COPY analyzers/AmberRow.Analyzers/ analyzers/AmberRow.Analyzers/
COPY src/AmberRow.Domain/ src/AmberRow.Domain/
COPY src/AmberRow.Application/ src/AmberRow.Application/
COPY src/AmberRow.Infrastructure/ src/AmberRow.Infrastructure/
COPY src/AmberRow.Api/ src/AmberRow.Api/

FROM backend AS migration-bundle
RUN dotnet ef migrations bundle \
      --project src/AmberRow.Infrastructure \
      --startup-project src/AmberRow.Infrastructure \
      --configuration Release \
      --output /out/efbundle

FROM backend AS publish
ARG BUILD_VERSION=local
COPY build-version /build-version
RUN if [ "$BUILD_VERSION" = local ]; then BUILD_VERSION=$(cat /build-version); fi \
 && dotnet publish src/AmberRow.Api \
      --configuration Release \
      --no-restore \
      -a $TARGETARCH \
      --self-contained false \
      --output /out \
      -p:OpenApiGenerateDocuments=false \
      -p:InformationalVersion=${BUILD_VERSION}

FROM mcr.microsoft.com/dotnet/aspnet:10.0.16 AS runtime
# The 10.0.16 image still ships glibc 2.39-0ubuntu8.12, which has CVE-2026-136270 (fixed in 8.13).
RUN apt-get update \
  && apt-get install --yes --no-install-recommends --only-upgrade libc6 libc-bin \
  && rm -rf /var/lib/apt/lists/*

FROM runtime AS migrator
COPY --from=migration-bundle /out/efbundle /efbundle
USER $APP_UID
ENTRYPOINT ["/efbundle"]

# Vercel runs this stage and serves the frontend from its CDN.
FROM runtime AS api
WORKDIR /app
COPY --from=publish /out ./
ENV ASPNETCORE_HTTP_PORTS=
USER $APP_UID
EXPOSE 8080
ENTRYPOINT ["dotnet", "AmberRow.Api.dll"]

FROM api AS app
COPY --from=client /repo/src/ClientApp/dist ./wwwroot
