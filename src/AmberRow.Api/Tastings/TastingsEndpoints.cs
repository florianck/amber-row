namespace AmberRow.Api.Tastings;

using Microsoft.AspNetCore.Http.HttpResults;

internal static class TastingsEndpoints
{
    public static IEndpointRouteBuilder MapTastingsEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var tastings = endpoints
            .MapGroup("/api/tastings")
            .WithTags("Tastings")
            .RequireAuthorization()
            .ProducesProblem(StatusCodes.Status401Unauthorized);
        tastings.MapGet("/allowance", Allowance).WithName("GetTastingAllowance");
        return endpoints;
    }

    private static async Task<Ok<TastingAllowance>> Allowance(
        Application.Tastings.Tastings tastings,
        CancellationToken cancellationToken
    ) => TypedResults.Ok(TastingAllowance.From(await tastings.Allowance(cancellationToken)));
}
