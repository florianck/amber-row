namespace AmberRow.Api.ErrorReporting;

using AmberRow.Application.ErrorReporting;

internal static class ErrorReportingEndpoints
{
    public static IEndpointRouteBuilder MapErrorReportingEndpoints(
        this IEndpointRouteBuilder endpoints
    )
    {
        var errorReporting = endpoints.MapGroup("/api/error-reporting").WithTags("ErrorReporting");
        errorReporting
            .MapGet("", (ErrorReporting feature) => feature.ForThePwa())
            .WithName("GetErrorReporting");
        return endpoints;
    }
}
