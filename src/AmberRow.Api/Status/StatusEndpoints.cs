namespace AmberRow.Api.Status;

using AmberRow.Application.Status;

internal static class StatusEndpoints
{
    public static IEndpointRouteBuilder MapStatusEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var status = endpoints.MapGroup("/api/status").WithTags("Status");
        status
            .MapGet("", (Status feature, CancellationToken cancellationToken) =>
                feature.Read(cancellationToken)
            )
            .WithName("GetStatus");
        return endpoints;
    }
}
