namespace AmberRow.Application.Bottles;

using AmberRow.Domain;
using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;

public sealed class Bottles(
    IBottleRepository bottles,
    IBottleReader reader,
    IUnitOfWork unitOfWork,
    ICurrentOwner currentOwner
)
{
    public async Task<Result<BottleDetails>> Add(
        CabinetId cabinet,
        BottleDraft draft,
        CancellationToken cancellationToken
    )
    {
        var owner = currentOwner.Id
            ?? throw new InvalidOperationException("Only a signed-in Owner adds a Bottle.");
        var ownerOfCabinet = await bottles.OwnerOfCabinet(cabinet, cancellationToken);
        if (
            Bottle
                .Add(owner, cabinet, ownerOfCabinet, draft)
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

        var ownerOfCabinet = changes.Cabinet is { } cabinet
            ? await bottles.OwnerOfCabinet(cabinet, cancellationToken)
            : null;
        if (bottle.Change(changes, ownerOfCabinet).IsFailure(out var refused))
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
        var ownerOfCabinet = await bottles.OwnerOfCabinet(cabinet, cancellationToken);
        if (ownerOfCabinet is null || ownerOfCabinet != currentOwner.Id)
        {
            return BottlesErrors.CabinetNotFound;
        }

        BottleSummary[] listed = [.. await reader.InCabinet(cabinet, cancellationToken)];
        return listed;
    }

    public async Task<Result<BottleDetails>> Find(
        BottleId id,
        CancellationToken cancellationToken
    ) => await reader.Find(id, cancellationToken) is { } found ? found : BottlesErrors.NotFound;
}
