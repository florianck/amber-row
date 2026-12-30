using System.Text.Json;
using System.Text.Json.Serialization;
using AmberRow.Api.Auth;
using AmberRow.Api.Autofill;
using AmberRow.Api.Bottles;
using AmberRow.Api.Cabinets;
using AmberRow.Api.Crawlers;
using AmberRow.Api.ErrorReporting;
using AmberRow.Api.Hosting;
using AmberRow.Api.Menus;
using AmberRow.Api.Photos;
using AmberRow.Api.Status;
using AmberRow.Api.Tastings;
using AmberRow.Application;
using AmberRow.Infrastructure;

var builder = WebApplication.CreateBuilder(args);
builder.ListenOnPortFromEnvironment();
builder.WriteJsonLogsToTheConsole();
builder.ReportErrorsToSentryWhenConfigured();
builder.Services.AddOpenApi();
builder.Services.AddProblemDetails();
builder.Services.ConfigureHttpJsonOptions(options =>
{
    options.SerializerOptions.NumberHandling = JsonNumberHandling.Strict;
    options.SerializerOptions.Converters.Add(
        new JsonStringEnumConverter(JsonNamingPolicy.KebabCaseLower)
    );
});
builder.Services.AddBuildVersion();
builder.Services.AddApplication();
builder.Services.AddInfrastructure(builder.Configuration);
builder.Services.AddAuth(builder.Configuration);
builder.Services.AddPhotoAddresses(builder.Configuration);
builder.Services.AddAutofill(builder.Configuration);
builder.Services.AddTastings(builder.Configuration);
if (BuildTimeOpenApiDocument.IsBeingGenerated)
{
    builder.Services.KeepDataProtectionKeysInMemory();
}

var app = builder.Build();
if (PhotoSweepCommand.IsRequestedBy(args))
{
    await using (app)
    {
        await PhotoSweepCommand.Run(app.Services, CancellationToken.None);
    }

    return;
}

app.UseExceptionHandler();
app.UseCrawlerExclusion();
app.UseFullResponsesForUnversionedFiles();
app.UseStaticFilesCachingFingerprintedAssets();
app.UseAuthentication();
app.UseAuthorization();
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.MapAuthEndpoints();
app.MapCabinetsEndpoints();
app.MapBottlesEndpoints();
app.MapAutofillEndpoints();
app.MapTastingsEndpoints();
app.MapMenusEndpoints();
app.MapStatusEndpoints();
app.MapErrorReportingEndpoints();
app.MapSinglePageAppFallback();
await app.RunAsync();
