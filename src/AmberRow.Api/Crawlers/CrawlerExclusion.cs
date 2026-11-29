namespace AmberRow.Api.Crawlers;

internal static class CrawlerExclusion
{
    private const string RobotsTxt = "User-agent: *\nDisallow: /\n";

    public static IApplicationBuilder UseCrawlerExclusion(this IApplicationBuilder app) =>
        app.Use(
            (context, next) =>
            {
                context.Response.Headers["X-Robots-Tag"] = "noindex";
                return next(context);
            }
        );

    public static IEndpointRouteBuilder MapRobotsTxt(this IEndpointRouteBuilder endpoints)
    {
        endpoints
            .MapGet("/robots.txt", () => Results.Text(RobotsTxt, "text/plain"))
            .ExcludeFromDescription();
        return endpoints;
    }
}
