using AmberRow.Api.Crawlers;
using AmberRow.Api.ErrorReporting;
using AmberRow.Api.Hosting;
using AmberRow.Api.Status;
using AmberRow.Application;
using AmberRow.Infrastructure;

var builder = WebApplication.CreateBuilder(args);
builder.ListenOnPortFromEnvironment();
builder.WriteJsonLogsToTheConsole();
builder.ReportErrorsToSentryWhenConfigured();
builder.Services.AddOpenApi();
builder.Services.AddBuildVersion();
builder.Services.AddApplication();
builder.Services.AddInfrastructure(builder.Configuration);

var app = builder.Build();
app.UseCrawlerExclusion();
app.UseStaticFiles();
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.MapRobotsTxt();
app.MapStatusEndpoints();
app.MapErrorReportingEndpoints();
app.MapSinglePageAppFallback();
await app.RunAsync();
