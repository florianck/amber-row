namespace AmberRow.Api.Bottles;

using AmberRow.Api.Problems;
using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;
using Microsoft.AspNetCore.Http.HttpResults;

internal static class BottlesEndpoints
{
    public static IEndpointRouteBuilder MapBottlesEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var bottles = endpoints
            .MapGroup("/api")
            .WithTags("Bottles")
            .RequireAuthorization()
            .ProducesProblem(StatusCodes.Status401Unauthorized);
        bottles
            .MapGet("/cabinets/{cabinetId:guid}/bottles", List)
            .WithName("ListBottles")
            .ProducesProblem(StatusCodes.Status404NotFound);
        bottles
            .MapPost("/cabinets/{cabinetId:guid}/bottles", Add)
            .WithName("AddBottle")
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status404NotFound);
        bottles
            .MapGet("/bottles/{id:guid}", Get)
            .WithName("GetBottle")
            .ProducesProblem(StatusCodes.Status404NotFound);
        bottles
            .MapPatch("/bottles/{id:guid}", Edit)
            .WithName("EditBottle")
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status404NotFound);
        bottles
            .MapDelete("/bottles/{id:guid}", Delete)
            .WithName("DeleteBottle")
            .ProducesProblem(StatusCodes.Status404NotFound);
        return endpoints;
    }

    private static async Task<Results<Ok<ListedBottle[]>, ProblemHttpResult>> List(
        Guid cabinetId,
        Application.Bottles.Bottles bottles,
        CancellationToken cancellationToken
    ) =>
        (await bottles.InCabinet(new CabinetId(cabinetId), cancellationToken)).Match<
            Results<Ok<ListedBottle[]>, ProblemHttpResult>
        >(
            listed => TypedResults.Ok(listed.Select(ListedBottle.From).ToArray()),
            error => error.ToProblem()
        );

    private static async Task<Results<Created<Bottle>, ProblemHttpResult>> Add(
        Guid cabinetId,
        NewBottle bottle,
        Application.Bottles.Bottles bottles,
        CancellationToken cancellationToken
    ) =>
        (await bottles.Add(new CabinetId(cabinetId), bottle.ToDraft(), cancellationToken)).Match<
            Results<Created<Bottle>, ProblemHttpResult>
        >(
            added => TypedResults.Created($"/api/bottles/{added.Id.Value}", Bottle.From(added)),
            error => error.ToProblem()
        );

    private static async Task<Results<Ok<Bottle>, ProblemHttpResult>> Get(
        Guid id,
        Application.Bottles.Bottles bottles,
        CancellationToken cancellationToken
    ) =>
        (await bottles.Find(new BottleId(id), cancellationToken)).Match<
            Results<Ok<Bottle>, ProblemHttpResult>
        >(found => TypedResults.Ok(Bottle.From(found)), error => error.ToProblem());

    private static async Task<Results<Ok<Bottle>, ProblemHttpResult>> Edit(
        Guid id,
        BottleChanges changes,
        Application.Bottles.Bottles bottles,
        CancellationToken cancellationToken
    ) =>
        (await bottles.Edit(new BottleId(id), changes.ToDomain(), cancellationToken)).Match<
            Results<Ok<Bottle>, ProblemHttpResult>
        >(edited => TypedResults.Ok(Bottle.From(edited)), error => error.ToProblem());

    private static async Task<Results<NoContent, ProblemHttpResult>> Delete(
        Guid id,
        Application.Bottles.Bottles bottles,
        CancellationToken cancellationToken
    ) =>
        (await bottles.Delete(new BottleId(id), cancellationToken)).IsFailure(out var refused)
            ? refused.ToProblem()
            : TypedResults.NoContent();
}
