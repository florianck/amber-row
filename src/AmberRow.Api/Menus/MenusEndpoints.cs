namespace AmberRow.Api.Menus;

using AmberRow.Api.Photos;
using AmberRow.Api.Problems;
using AmberRow.Domain.Cabinets;
using Microsoft.AspNetCore.Http.HttpResults;

internal static class MenusEndpoints
{
    public static IEndpointRouteBuilder MapMenusEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var menus = endpoints.MapGroup("/api/menus").WithTags("Menus");
        menus
            .MapGet("/{cabinetId:guid}", Get)
            .WithName("GetMenu")
            .AllowAnonymous()
            .ProducesProblem(StatusCodes.Status404NotFound);
        menus
            .MapGet("/{cabinetId:guid}/link", Link)
            .WithName("GetMenuLink")
            .RequireAuthorization()
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status404NotFound);
        return endpoints;
    }

    private static async Task<Results<Ok<Menu>, ProblemHttpResult>> Get(
        Guid cabinetId,
        Application.Menus.Menus menus,
        PhotoAddresses photos,
        CancellationToken cancellationToken
    ) =>
        (await menus.Of(new CabinetId(cabinetId), cancellationToken)).Match<
            Results<Ok<Menu>, ProblemHttpResult>
        >(menu => TypedResults.Ok(Menu.From(menu, photos)), error => error.ToProblem());

    private static async Task<Results<Ok<MenuLink>, ProblemHttpResult>> Link(
        Guid cabinetId,
        Application.Menus.Menus menus,
        CancellationToken cancellationToken
    ) =>
        (await menus.LinkTo(new CabinetId(cabinetId), cancellationToken)).Match<
            Results<Ok<MenuLink>, ProblemHttpResult>
        >(link => TypedResults.Ok(MenuLink.From(link)), error => error.ToProblem());
}
