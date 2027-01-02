namespace AmberRow.Api.Autofill;

using AmberRow.Api.Problems;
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
        autofill
            .MapPost("/lookup", LookUp)
            .WithName("LookUpBottle")
            .Produces<LookupStep>(StatusCodes.Status200OK, LookupStream.ContentType)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status409Conflict);
        return endpoints;
    }

    private static async Task<Results<Ok<AutofillSuggestion>, ProblemHttpResult>> Suggest(
        PhotosToRead photos,
        Application.Autofill.Autofill autofill,
        CancellationToken cancellationToken
    ) =>
        photos.Keys().IsFailure(out var invalid, out var keys)
            ? invalid.ToProblem()
            : (await autofill.Suggest(keys, photos.LabelOnly, cancellationToken)).Match<
                Results<Ok<AutofillSuggestion>, ProblemHttpResult>
            >(
                suggestion => TypedResults.Ok(AutofillSuggestion.From(suggestion)),
                error => error.ToProblem()
            );

    private static async Task<IResult> LookUp(
        BottleToLookUp bottle,
        Application.Autofill.Autofill autofill,
        CancellationToken cancellationToken
    ) =>
        (await autofill.ReserveLookup(bottle.Facts(), cancellationToken)).Match<IResult>(
            reserved => new LookupStream(autofill, reserved),
            error => error.ToProblem()
        );

    private static async Task<Ok<AutofillAllowance>> Allowance(
        Application.Autofill.Autofill autofill,
        CancellationToken cancellationToken
    ) =>
        TypedResults.Ok(
            AutofillAllowance.From(
                await autofill.Allowance(cancellationToken),
                await autofill.LookupsLeft(cancellationToken)
            )
        );
}
