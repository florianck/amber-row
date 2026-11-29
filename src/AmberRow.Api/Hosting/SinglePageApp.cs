namespace AmberRow.Api.Hosting;

internal static class SinglePageApp
{
    public static IEndpointRouteBuilder MapSinglePageAppFallback(
        this IEndpointRouteBuilder endpoints
    )
    {
        endpoints.MapFallback("/api/{**path}", () => Results.NotFound());
        endpoints.MapFallbackToFile("index.html");
        return endpoints;
    }
}
