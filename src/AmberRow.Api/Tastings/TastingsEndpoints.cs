namespace AmberRow.Api.Tastings;

using AmberRow.Api.Photos;
using AmberRow.Api.Problems;
using AmberRow.Application.Tastings;
using AmberRow.Domain.Cabinets;
using AmberRow.Domain.Tastings;
using Microsoft.AspNetCore.Http.HttpResults;

internal static class TastingsEndpoints
{
    public static IEndpointRouteBuilder MapTastingsEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var tastings = endpoints
            .MapGroup("/api")
            .WithTags("Tastings")
            .RequireAuthorization()
            .ProducesProblem(StatusCodes.Status401Unauthorized);
        tastings.MapGet("/tastings/allowance", Allowance).WithName("GetTastingAllowance");
        tastings
            .MapGet("/cabinets/{cabinetId:guid}/tastings", List)
            .WithName("ListTastings")
            .ProducesProblem(StatusCodes.Status404NotFound);
        tastings
            .MapPost("/cabinets/{cabinetId:guid}/tastings", LineUpByHand)
            .WithName("LineUpTasting")
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status404NotFound);
        tastings
            .MapPost("/cabinets/{cabinetId:guid}/tastings/suggested", Suggest)
            .WithName("SuggestTasting")
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict)
            .ProducesProblem(StatusCodes.Status503ServiceUnavailable);
        tastings
            .MapGet("/tastings/{id:guid}", Get)
            .WithName("GetTasting")
            .ProducesProblem(StatusCodes.Status404NotFound);
        tastings
            .MapPut("/tastings/{id:guid}/line-up", SetLineUp)
            .WithName("SetTastingLineUp")
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);
        tastings
            .MapPut("/tastings/{id:guid}/completion", Complete)
            .WithName("CompleteTasting")
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status404NotFound);
        tastings
            .MapDelete("/tastings/{id:guid}", Delete)
            .WithName("DeleteTasting")
            .ProducesProblem(StatusCodes.Status404NotFound);
        return endpoints;
    }

    private static async Task<Ok<TastingAllowance>> Allowance(
        Application.Tastings.Tastings tastings,
        CancellationToken cancellationToken
    ) => TypedResults.Ok(TastingAllowance.From(await tastings.Allowance(cancellationToken)));

    private static async Task<Results<Ok<ListedTasting[]>, ProblemHttpResult>> List(
        Guid cabinetId,
        Application.Tastings.Tastings tastings,
        PhotoAddresses photos,
        CancellationToken cancellationToken
    ) =>
        (await tastings.InCabinet(new CabinetId(cabinetId), cancellationToken)).Match<
            Results<Ok<ListedTasting[]>, ProblemHttpResult>
        >(
            listed =>
                TypedResults.Ok(
                    listed.Select(summary => ListedTasting.From(summary, photos)).ToArray()
                ),
            error => error.ToProblem()
        );

    private static async Task<Results<Created<Tasting>, ProblemHttpResult>> LineUpByHand(
        Guid cabinetId,
        NewTasting tasting,
        Application.Tastings.Tastings tastings,
        PhotoAddresses photos,
        CancellationToken cancellationToken
    ) =>
        (
            await tastings.LineUpByHand(
                new CabinetId(cabinetId),
                tasting.ToDomain(),
                cancellationToken
            )
        ).Match<Results<Created<Tasting>, ProblemHttpResult>>(
            lined => Created(lined, photos),
            error => error.ToProblem()
        );

    private static async Task<Results<Created<Tasting>, ProblemHttpResult>> Suggest(
        Guid cabinetId,
        NewSuggestedTasting request,
        Application.Tastings.Tastings tastings,
        PhotoAddresses photos,
        CancellationToken cancellationToken
    ) =>
        (
            await tastings.Suggest(new CabinetId(cabinetId), request.ToDomain(), cancellationToken)
        ).Match<Results<Created<Tasting>, ProblemHttpResult>>(
            suggested => Created(suggested, photos),
            error => error.ToProblem()
        );

    private static Created<Tasting> Created(TastingDetails tasting, PhotoAddresses photos) =>
        TypedResults.Created($"/api/tastings/{tasting.Id.Value}", Tasting.From(tasting, photos));

    private static async Task<Results<Ok<Tasting>, ProblemHttpResult>> Get(
        Guid id,
        Application.Tastings.Tastings tastings,
        PhotoAddresses photos,
        CancellationToken cancellationToken
    ) =>
        (await tastings.Find(new TastingId(id), cancellationToken)).Match<
            Results<Ok<Tasting>, ProblemHttpResult>
        >(found => TypedResults.Ok(Tasting.From(found, photos)), error => error.ToProblem());

    private static async Task<Results<Ok<Tasting>, ProblemHttpResult>> SetLineUp(
        Guid id,
        NewLineUp lineUp,
        Application.Tastings.Tastings tastings,
        PhotoAddresses photos,
        CancellationToken cancellationToken
    ) =>
        lineUp.ToDomain().IsFailure(out var invalid, out var entries)
            ? invalid.ToProblem()
            : (await tastings.SetLineUp(new TastingId(id), entries, cancellationToken)).Match<
                Results<Ok<Tasting>, ProblemHttpResult>
            >(
                changed => TypedResults.Ok(Tasting.From(changed, photos)),
                error => error.ToProblem()
            );

    private static async Task<Results<Ok<Tasting>, ProblemHttpResult>> Complete(
        Guid id,
        NewCompletion completion,
        Application.Tastings.Tastings tastings,
        PhotoAddresses photos,
        CancellationToken cancellationToken
    ) =>
        (
            await tastings.Complete(
                new TastingId(id),
                completion.FavouriteDramId is { } favourite ? new DramId(favourite) : null,
                cancellationToken
            )
        ).Match<Results<Ok<Tasting>, ProblemHttpResult>>(
            completed => TypedResults.Ok(Tasting.From(completed, photos)),
            error => error.ToProblem()
        );

    private static async Task<Results<NoContent, ProblemHttpResult>> Delete(
        Guid id,
        Application.Tastings.Tastings tastings,
        CancellationToken cancellationToken
    ) =>
        (await tastings.Delete(new TastingId(id), cancellationToken)).IsFailure(out var refused)
            ? refused.ToProblem()
            : TypedResults.NoContent();
}
