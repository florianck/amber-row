namespace AmberRow.Api.Hosting;

using Microsoft.Net.Http.Headers;

internal static class SinglePageApp
{
    private static readonly PathString FingerprintedAssets = "/assets";
    private static readonly PathString Api = "/api";

    public static IApplicationBuilder UseFullResponsesForUnversionedFiles(
        this IApplicationBuilder app
    ) =>
        app.Use(
            (context, next) =>
            {
                var path = context.Request.Path;
                if (
                    path.StartsWithSegments(FingerprintedAssets, StringComparison.Ordinal)
                    || path.StartsWithSegments(Api, StringComparison.Ordinal)
                )
                {
                    return next(context);
                }

                context.Request.Headers.Remove(HeaderNames.IfNoneMatch);
                context.Request.Headers.Remove(HeaderNames.IfModifiedSince);
                context.Response.OnStarting(() =>
                {
                    context.Response.Headers.Remove(HeaderNames.ETag);
                    context.Response.Headers.Remove(HeaderNames.LastModified);
                    context.Response.Headers.CacheControl = "no-cache";
                    return Task.CompletedTask;
                });
                return next(context);
            }
        );

    public static IEndpointRouteBuilder MapSinglePageAppFallback(
        this IEndpointRouteBuilder endpoints
    )
    {
        endpoints.MapFallback("/api/{**path}", () => Results.NotFound());
        endpoints.MapFallbackToFile("index.html");
        return endpoints;
    }
}
