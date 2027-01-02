namespace AmberRow.Application.Bottles;

using AmberRow.Domain;
using AmberRow.Domain.Auth;
using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;

public sealed class Bottles(
    IBottleRepository bottles,
    IBottleReader reader,
    IUnitOfWork unitOfWork,
    ICurrentOwner currentOwner,
    IPhotoStore photos,
    IReceipts receipts,
    TimeProvider clock
)
{
    /// <returns>Null if the client sent no list of Receipts at all.</returns>
    public OpenedReceipts? Open(IReadOnlyList<string>? sent)
    {
        if (sent is null)
        {
            return null;
        }

        var opened = sent.Select(receipts.Open).ToList();
        return new(
            [.. opened.SelectMany(proven => proven ?? [])],
            SomeUnreadable: opened.Contains(item: null)
        );
    }

    public async Task<Result<BottleDetails>> Add(
        CabinetId cabinet,
        BottleDraft draft,
        CancellationToken cancellationToken
    )
    {
        var addedByAMember = await bottles.HasMember(cabinet, SignedInOwner(), cancellationToken);
        var storedPhotos = new List<PhotoKey>();
        IEnumerable<PhotoKey> mainPhotoFirst = draft.MainPhoto is { } main
            ? [main, .. draft.Photos]
            : draft.Photos;
        foreach (var photo in mainPhotoFirst.Distinct().Take(Photo.MaximumPerBottle))
        {
            if (await photos.Exists(photo, cancellationToken))
            {
                storedPhotos.Add(photo);
            }
        }

        if (
            Bottle
                .Add(cabinet, addedByAMember, draft, storedPhotos)
                .IsFailure(out var refused, out var added)
        )
        {
            return refused;
        }

        bottles.Add(added);
        await unitOfWork.SaveChanges(cancellationToken);
        return BottleDetails.Of(added);
    }

    public async Task<Result<BottleDetails>> Edit(
        BottleId id,
        BottleChanges changes,
        CancellationToken cancellationToken
    )
    {
        if (await bottles.Find(id, cancellationToken) is not { } bottle)
        {
            return BottlesErrors.NotFound;
        }

        var movedByAMemberOfTheTarget =
            changes.Cabinet is { } cabinet
            && await bottles.HasMember(cabinet, SignedInOwner(), cancellationToken);
        if (bottle.Change(changes, movedByAMemberOfTheTarget).IsFailure(out var refused))
        {
            return refused;
        }

        await unitOfWork.SaveChanges(cancellationToken);
        return BottleDetails.Of(bottle);
    }

    public async Task<Result> Delete(BottleId id, CancellationToken cancellationToken)
    {
        if (await bottles.Find(id, cancellationToken) is not { } bottle)
        {
            return BottlesErrors.NotFound;
        }

        bottles.Remove(bottle);
        await unitOfWork.SaveChanges(cancellationToken);
        return Result.Success;
    }

    public async Task<Result<BottleSummary[]>> InCabinet(
        CabinetId cabinet,
        CancellationToken cancellationToken
    )
    {
        var isMember =
            currentOwner.Id is { } owner
            && await bottles.HasMember(cabinet, owner, cancellationToken);
        if (Bottle.OpenedByAMember(isMember).IsFailure(out var notAMember))
        {
            return notAMember;
        }

        BottleSummary[] listed = [.. await reader.InCabinet(cabinet, cancellationToken)];
        return listed;
    }

    public async Task<Result<BottleDetails>> Find(
        BottleId id,
        CancellationToken cancellationToken
    ) => await reader.Find(id, cancellationToken) is { } found ? found : BottlesErrors.NotFound;

    public async Task<Result<PhotoKey>> StorePhoto(
        ReadOnlyMemory<byte> upload,
        CancellationToken cancellationToken
    )
    {
        if (Photo.Of(upload).IsFailure(out var refused, out var photo))
        {
            return refused;
        }

        var key = PhotoKey.NewRandom();
        await photos.Put(key, photo, cancellationToken);
        return key;
    }

    public async Task<Result<BottleDetails>> AddPhoto(
        BottleId id,
        PhotoKey photo,
        CancellationToken cancellationToken
    )
    {
        if (await bottles.Find(id, cancellationToken) is not { } bottle)
        {
            return BottlesErrors.NotFound;
        }

        if (
            bottle
                .AddPhoto(photo, await photos.Exists(photo, cancellationToken))
                .IsFailure(out var refused)
        )
        {
            return refused;
        }

        await unitOfWork.SaveChanges(cancellationToken);
        return BottleDetails.Of(bottle);
    }

    public Task<Result<BottleDetails>> RemovePhoto(
        BottleId id,
        PhotoKey photo,
        CancellationToken cancellationToken
    ) => ChangePhotos(id, bottle => bottle.RemovePhoto(photo), cancellationToken);

    public Task<Result<BottleDetails>> MarkAsMainPhoto(
        BottleId id,
        PhotoKey photo,
        CancellationToken cancellationToken
    ) => ChangePhotos(id, bottle => bottle.MarkAsMainPhoto(photo), cancellationToken);

    public async Task<Result<BottleDetails>> ReplacePhoto(
        BottleId id,
        PhotoKey photo,
        PhotoKey replacement,
        CancellationToken cancellationToken
    )
    {
        var replacementIsStored = await photos.Exists(replacement, cancellationToken);
        return await ChangePhotos(
            id,
            bottle => bottle.ReplacePhoto(photo, replacement, replacementIsStored),
            cancellationToken
        );
    }

    public async Task<PhotoSweepReport> SweepPhotos(CancellationToken cancellationToken)
    {
        var stored = await photos.List(cancellationToken);
        var sweep = PhotoSweep.Of(
            stored,
            await reader.ReferencedPhotos(cancellationToken),
            clock.GetUtcNow()
        );
        foreach (var key in sweep.Unreferenced)
        {
            await photos.Delete(key, cancellationToken);
        }

        return new PhotoSweepReport(sweep.Kept, sweep.Unreferenced.Count);
    }

    private async Task<Result<BottleDetails>> ChangePhotos(
        BottleId id,
        Func<Bottle, Result> change,
        CancellationToken cancellationToken
    )
    {
        if (await bottles.Find(id, cancellationToken) is not { } bottle)
        {
            return BottlesErrors.NotFound;
        }

        if (change(bottle).IsFailure(out var refused))
        {
            return refused;
        }

        await unitOfWork.SaveChanges(cancellationToken);
        return BottleDetails.Of(bottle);
    }

    private OwnerId SignedInOwner() =>
        currentOwner.Id
        ?? throw new InvalidOperationException("Only a signed-in Owner works with Bottles.");
}
