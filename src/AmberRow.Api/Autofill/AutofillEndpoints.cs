namespace AmberRow.Api.Autofill;

using AmberRow.Api.Problems;
using AmberRow.Domain;
using Microsoft.AspNetCore.Http.HttpResults;

internal static class AutofillEndpoints
{
    public static IEndpointRouteBuilder MapAutofillEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var autofill = endpoints
            .MapGroup("/api/autofill")
            .WithTags("Autofill")
            .RequireAuthorization()
            .ProducesProblem(StatusCodes.Status401Unauthorized);
        autofill
            .MapPost("", Suggest)
            .WithName("AutofillBottle")
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict)
            .ProducesProblem(StatusCodes.Status503ServiceUnavailable);
        autofill.MapGet("/allowance", Allowance).WithName("GetAutofillAllowance");
        return endpoints;
    }

    private static async Task<Results<Ok<AutofillSuggestion>, ProblemHttpResult>> Suggest(
        PhotoToRead photo,
        Application.Autofill.Autofill autofill,
        CancellationToken cancellationToken
    ) =>
        PhotoKey.Parse(photo.Photo).IsFailure(out var invalid, out var key)
            ? invalid.ToProblem()
            : (await autofill.Suggest(key, cancellationToken)).Match<
                Results<Ok<AutofillSuggestion>, ProblemHttpResult>
            >(
                suggestion => TypedResults.Ok(AutofillSuggestion.From(suggestion)),
                error => error.ToProblem()
            );

    private static async Task<Ok<AutofillAllowance>> Allowance(
        Application.Autofill.Autofill autofill,
        CancellationToken cancellationToken
    ) => TypedResults.Ok(AutofillAllowance.From(await autofill.Allowance(cancellationToken)));
}
