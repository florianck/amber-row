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

    public static IApplicationBuilder UseStaticFilesCachingFingerprintedAssets(
        this IApplicationBuilder app
    ) =>
        app.UseStaticFiles(
            new StaticFileOptions
            {
                OnPrepareResponse = served =>
                {
                    var response = served.Context.Response;
                    if (
                        response.StatusCode < StatusCodes.Status400BadRequest
                        && served.Context.Request.Path.StartsWithSegments(
                            FingerprintedAssets,
                            StringComparison.Ordinal
                        )
                    )
                    {
                        // Vercel's CDN caches a function response only with s-maxage or with max-age and immutable.
                        response.Headers.CacheControl = "public, max-age=31536000, immutable";
                    }
                },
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
