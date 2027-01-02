namespace AmberRow.Api.Bottles;

using AmberRow.Api.Photos;
using AmberRow.Api.Problems;
using AmberRow.Application.Bottles;
using AmberRow.Domain;
using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Mvc;

internal static class BottlesEndpoints
{
    private const int MultipartFormOverheadBytes = 64 * 1024;

    private const long PhotoUploadLimit = Photo.MaximumBytes + MultipartFormOverheadBytes;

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
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);
        bottles
            .MapDelete("/bottles/{id:guid}", Delete)
            .WithName("DeleteBottle")
            .ProducesProblem(StatusCodes.Status404NotFound);
        bottles
            .MapPost("/bottles/{id:guid}/photos", AddPhoto)
            .WithName("AddBottlePhoto")
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status404NotFound);
        bottles
            .MapDelete("/bottles/{id:guid}/photos/{key}", RemovePhoto)
            .WithName("RemoveBottlePhoto")
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status404NotFound);
        bottles
            .MapPut("/bottles/{id:guid}/photos/{key}", ReplacePhoto)
            .WithName("ReplaceBottlePhoto")
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status404NotFound);
        bottles
            .MapPut("/bottles/{id:guid}/main-photo", MarkAsMainPhoto)
            .WithName("MarkBottleMainPhoto")
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status404NotFound);
        bottles
            .MapPost("/photos", StorePhoto)
            .WithName("StorePhoto")
            .DisableAntiforgery()
            .WithMetadata(new RequestSizeLimitAttribute(PhotoUploadLimit))
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status413PayloadTooLarge);
        return endpoints;
    }

    private static async Task<Results<Ok<ListedBottle[]>, ProblemHttpResult>> List(
        Guid cabinetId,
        Application.Bottles.Bottles bottles,
        PhotoAddresses photos,
        CancellationToken cancellationToken
    ) =>
        (await bottles.InCabinet(new CabinetId(cabinetId), cancellationToken)).Match<
            Results<Ok<ListedBottle[]>, ProblemHttpResult>
        >(
            listed =>
                TypedResults.Ok(
                    listed.Select(summary => ListedBottle.From(summary, photos)).ToArray()
                ),
            error => error.ToProblem()
        );

    private static async Task<Results<Created<Bottle>, ProblemHttpResult>> Add(
        Guid cabinetId,
        NewBottle bottle,
        Application.Bottles.Bottles bottles,
        PhotoAddresses photos,
        CancellationToken cancellationToken
    ) =>
        bottle.ToDraft().IsFailure(out var invalid, out var draft)
            ? invalid.ToProblem()
            : (
                await bottles.Add(
                    new CabinetId(cabinetId),
                    draft with
                    {
                        Receipts = bottles.Open(bottle.Receipts),
                    },
                    cancellationToken
                )
            ).Match<Results<Created<Bottle>, ProblemHttpResult>>(
                added =>
                    TypedResults.Created(
                        $"/api/bottles/{added.Id.Value}",
                        Bottle.From(added, photos)
                    ),
                error => error.ToProblem()
            );

    private static async Task<Results<Ok<Bottle>, ProblemHttpResult>> Get(
        Guid id,
        Application.Bottles.Bottles bottles,
        PhotoAddresses photos,
        CancellationToken cancellationToken
    ) =>
        (await bottles.Find(new BottleId(id), cancellationToken)).Match<
            Results<Ok<Bottle>, ProblemHttpResult>
        >(found => TypedResults.Ok(Bottle.From(found, photos)), error => error.ToProblem());

    private static Task<Results<Ok<Bottle>, ProblemHttpResult>> AddPhoto(
        Guid id,
        PhotoChoice photo,
        Application.Bottles.Bottles bottles,
        PhotoAddresses photos,
        CancellationToken cancellationToken
    ) =>
        ChangePhotos(
            photo.Key,
            key => bottles.AddPhoto(new BottleId(id), key, cancellationToken),
            photos
        );

    private static Task<Results<Ok<Bottle>, ProblemHttpResult>> RemovePhoto(
        Guid id,
        string key,
        Application.Bottles.Bottles bottles,
        PhotoAddresses photos,
        CancellationToken cancellationToken
    ) =>
        ChangePhotos(
            key,
            parsed => bottles.RemovePhoto(new BottleId(id), parsed, cancellationToken),
            photos
        );

    private static Task<Results<Ok<Bottle>, ProblemHttpResult>> ReplacePhoto(
        Guid id,
        string key,
        PhotoChoice replacement,
        Application.Bottles.Bottles bottles,
        PhotoAddresses photos,
        CancellationToken cancellationToken
    ) =>
        ChangePhotos(
            key,
            parsed =>
                PhotoKey.Parse(replacement.Key).IsFailure(out var invalid, out var replacementKey)
                    ? Task.FromResult<Result<BottleDetails>>(invalid)
                    : bottles.ReplacePhoto(
                        new BottleId(id),
                        parsed,
                        replacementKey,
                        cancellationToken
                    ),
            photos
        );

    private static Task<Results<Ok<Bottle>, ProblemHttpResult>> MarkAsMainPhoto(
        Guid id,
        PhotoChoice photo,
        Application.Bottles.Bottles bottles,
        PhotoAddresses photos,
        CancellationToken cancellationToken
    ) =>
        ChangePhotos(
            photo.Key,
            key => bottles.MarkAsMainPhoto(new BottleId(id), key, cancellationToken),
            photos
        );

    private static async Task<Results<Ok<Bottle>, ProblemHttpResult>> ChangePhotos(
        string typedKey,
        Func<PhotoKey, Task<Result<BottleDetails>>> change,
        PhotoAddresses photos
    ) =>
        PhotoKey.Parse(typedKey).IsFailure(out var invalid, out var key)
            ? invalid.ToProblem()
            : (await change(key)).Match<Results<Ok<Bottle>, ProblemHttpResult>>(
                changed => TypedResults.Ok(Bottle.From(changed, photos)),
                error => error.ToProblem()
            );

    private static async Task<Results<Created<StoredPhoto>, ProblemHttpResult>> StorePhoto(
        IFormFile? photo,
        Application.Bottles.Bottles bottles,
        CancellationToken cancellationToken
    )
    {
        if (photo?.Length > Photo.MaximumBytes)
        {
            return PhotoErrors.TooLarge.ToProblem();
        }

        using var upload = new MemoryStream();
        if (photo is not null)
        {
            await photo.CopyToAsync(upload, cancellationToken);
        }

        return (await bottles.StorePhoto(upload.ToArray(), cancellationToken)).Match<
            Results<Created<StoredPhoto>, ProblemHttpResult>
        >(
            key => TypedResults.Created((string?)null, new StoredPhoto(key.Value)),
            error => error.ToProblem()
        );
    }

    private static async Task<Results<Ok<Bottle>, ProblemHttpResult>> Edit(
        Guid id,
        BottleChanges changes,
        Application.Bottles.Bottles bottles,
        PhotoAddresses photos,
        CancellationToken cancellationToken
    ) =>
        changes.ToDomain().IsFailure(out var invalid, out var domainChanges)
            ? invalid.ToProblem()
            : (
                await bottles.Edit(
                    new BottleId(id),
                    WithOpenedReceipts(domainChanges, bottles.Open(changes.Details?.Receipts)),
                    cancellationToken
                )
            ).Match<Results<Ok<Bottle>, ProblemHttpResult>>(
                edited => TypedResults.Ok(Bottle.From(edited, photos)),
                error => error.ToProblem()
            );

    private static Domain.Bottles.BottleChanges WithOpenedReceipts(
        Domain.Bottles.BottleChanges changes,
        OpenedReceipts? receipts
    ) =>
        changes.Draft is { } draft
            ? changes with
            {
                Draft = draft with { Receipts = receipts },
            }
            : changes;

    private static async Task<Results<NoContent, ProblemHttpResult>> Delete(
        Guid id,
        Application.Bottles.Bottles bottles,
        CancellationToken cancellationToken
    ) =>
        (await bottles.Delete(new BottleId(id), cancellationToken)).IsFailure(out var refused)
            ? refused.ToProblem()
            : TypedResults.NoContent();
}
