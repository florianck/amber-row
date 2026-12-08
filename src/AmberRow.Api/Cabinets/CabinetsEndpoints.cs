namespace AmberRow.Api.Cabinets;

using AmberRow.Api.Problems;
using AmberRow.Application.Cabinets;
using AmberRow.Domain.Auth;
using AmberRow.Domain.Cabinets;
using Microsoft.AspNetCore.Http.HttpResults;

internal static class CabinetsEndpoints
{
    public static IEndpointRouteBuilder MapCabinetsEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var cabinets = endpoints
            .MapGroup("/api/cabinets")
            .WithTags("Cabinets")
            .RequireAuthorization()
            .ProducesProblem(StatusCodes.Status401Unauthorized);
        cabinets.MapGet("", List).WithName("ListCabinets");
        cabinets
            .MapPost("", Create)
            .WithName("CreateCabinet")
            .ProducesProblem(StatusCodes.Status400BadRequest);
        cabinets
            .MapGet("/{id:guid}", Get)
            .WithName("GetCabinet")
            .ProducesProblem(StatusCodes.Status404NotFound);
        cabinets
            .MapPatch("/{id:guid}", Rename)
            .WithName("RenameCabinet")
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status404NotFound);
        cabinets
            .MapDelete("/{id:guid}", Delete)
            .WithName("DeleteCabinet")
            .ProducesProblem(StatusCodes.Status404NotFound);
        cabinets
            .MapGet("/{id:guid}/members", ListMembers)
            .WithName("ListCabinetMembers")
            .ProducesProblem(StatusCodes.Status404NotFound);
        cabinets
            .MapDelete("/{id:guid}/members/{ownerId:guid}", EndMembership)
            .WithName("EndCabinetMembership")
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);
        return endpoints;
    }

    private static async Task<Ok<Cabinet[]>> List(
        Application.Cabinets.Cabinets cabinets,
        CancellationToken cancellationToken
    ) => TypedResults.Ok((await cabinets.All(cancellationToken)).Select(Cabinet.From).ToArray());

    private static async Task<Results<Created<Cabinet>, ProblemHttpResult>> Create(
        NewCabinet cabinet,
        Application.Cabinets.Cabinets cabinets,
        CancellationToken cancellationToken
    ) =>
        (await cabinets.Create(cabinet, cancellationToken)).Match<
            Results<Created<Cabinet>, ProblemHttpResult>
        >(
            created =>
                TypedResults.Created($"/api/cabinets/{created.Id.Value}", Cabinet.From(created)),
            error => error.ToProblem()
        );

    private static async Task<Results<Ok<Cabinet>, ProblemHttpResult>> Get(
        Guid id,
        Application.Cabinets.Cabinets cabinets,
        CancellationToken cancellationToken
    ) =>
        (await cabinets.Find(new CabinetId(id), cancellationToken)).Match<
            Results<Ok<Cabinet>, ProblemHttpResult>
        >(found => TypedResults.Ok(Cabinet.From(found)), error => error.ToProblem());

    private static async Task<Results<Ok<Cabinet>, ProblemHttpResult>> Rename(
        Guid id,
        CabinetRename rename,
        Application.Cabinets.Cabinets cabinets,
        CancellationToken cancellationToken
    ) =>
        (await cabinets.Rename(new CabinetId(id), rename, cancellationToken)).Match<
            Results<Ok<Cabinet>, ProblemHttpResult>
        >(renamed => TypedResults.Ok(Cabinet.From(renamed)), error => error.ToProblem());

    private static async Task<Results<NoContent, ProblemHttpResult>> Delete(
        Guid id,
        Application.Cabinets.Cabinets cabinets,
        CancellationToken cancellationToken
    ) =>
        (await cabinets.Delete(new CabinetId(id), cancellationToken)).IsFailure(out var refused)
            ? refused.ToProblem()
            : TypedResults.NoContent();

    private static async Task<Results<Ok<Member[]>, ProblemHttpResult>> ListMembers(
        Guid id,
        Application.Cabinets.Cabinets cabinets,
        CancellationToken cancellationToken
    ) =>
        (await cabinets.Members(new CabinetId(id), cancellationToken)).Match<
            Results<Ok<Member[]>, ProblemHttpResult>
        >(
            members => TypedResults.Ok(members.Select(Member.From).ToArray()),
            error => error.ToProblem()
        );

    private static async Task<Results<NoContent, ProblemHttpResult>> EndMembership(
        Guid id,
        Guid ownerId,
        Application.Cabinets.Cabinets cabinets,
        CancellationToken cancellationToken
    ) =>
        (
            await cabinets.EndMembership(new CabinetId(id), new OwnerId(ownerId), cancellationToken)
        ).IsFailure(out var refused)
            ? refused.ToProblem()
            : TypedResults.NoContent();
}
