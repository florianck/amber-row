namespace AmberRow.Api.Crawlers;

internal static class CrawlerExclusion
{
    public static IApplicationBuilder UseCrawlerExclusion(this IApplicationBuilder app) =>
        app.Use(
            (context, next) =>
            {
                context.Response.Headers["X-Robots-Tag"] = "noindex";
                return next(context);
            }
        );
}
