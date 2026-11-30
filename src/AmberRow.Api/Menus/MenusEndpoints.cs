namespace AmberRow.Api.Menus;

using AmberRow.Api.Photos;
using AmberRow.Api.Problems;
using AmberRow.Domain;
using AmberRow.Domain.Bottles;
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
        menus
            .MapGet("/{cabinetId:guid}/printed-menu", PrintWholeMenu)
            .Printed()
            .WithName("GetPrintedMenu");
        menus
            .MapGet("/{cabinetId:guid}/cover-page", PrintCoverPage)
            .Printed()
            .WithName("GetCoverPage");
        endpoints
            .MapGet("/api/bottles/{bottleId:guid}/menu-page", PrintMenuPage)
            .WithTags("Menus")
            .Printed()
            .WithName("GetMenuPage");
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

    private static RouteHandlerBuilder Printed(this RouteHandlerBuilder endpoint) =>
        endpoint
            .RequireAuthorization()
            .Produces(StatusCodes.Status200OK, contentType: PdfMediaType)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status404NotFound);

    private const string PdfMediaType = "application/pdf";

    private static async Task<IResult> PrintWholeMenu(
        Guid cabinetId,
        Application.Menus.Menus menus,
        CancellationToken cancellationToken
    ) =>
        Download(
            await menus.PrintWholeMenu(new CabinetId(cabinetId), cancellationToken),
            "Gedruckte Karte"
        );

    private static async Task<IResult> PrintCoverPage(
        Guid cabinetId,
        Application.Menus.Menus menus,
        CancellationToken cancellationToken
    ) =>
        Download(
            await menus.PrintCoverPage(new CabinetId(cabinetId), cancellationToken),
            "Titelseite"
        );

    private static async Task<IResult> PrintMenuPage(
        Guid bottleId,
        Application.Menus.Menus menus,
        CancellationToken cancellationToken
    ) =>
        Download(
            await menus.PrintMenuPage(new BottleId(bottleId), cancellationToken),
            "Kartenseite"
        );

    private static IResult Download(
        Result<Application.Menus.PrintedMenuFile> printed,
        string kind
    ) =>
        printed.Match<IResult>(
            file => TypedResults.File(file.Pdf.ToArray(), PdfMediaType, $"{kind} {file.Title}.pdf"),
            error => error.ToProblem()
        );

    private static async Task<Results<Ok<MenuLink>, ProblemHttpResult>> Link(
        Guid cabinetId,
        Application.Menus.Menus menus,
        CancellationToken cancellationToken
    ) =>
        (await menus.LinkTo(new CabinetId(cabinetId), cancellationToken)).Match<
            Results<Ok<MenuLink>, ProblemHttpResult>
        >(link => TypedResults.Ok(MenuLink.From(link)), error => error.ToProblem());
}
