namespace AmberRow.Domain.Tastings;

using AmberRow.Domain.Auth;
using AmberRow.Domain.Cabinets;

public interface ITastingRepository
{
    Task<bool> HasMember(CabinetId cabinet, OwnerId owner, CancellationToken cancellationToken);

    Task<Tasting?> Find(TastingId id, CancellationToken cancellationToken);

    Task<IReadOnlyList<Tasting>> InCabinet(CabinetId cabinet, CancellationToken cancellationToken);

    Task<Result<Tasting>> Change(
        TastingId id,
        Func<Tasting, Task<Result>> change,
        CancellationToken cancellationToken
    );

    Task<Result<Tasting>> Add(
        CabinetId cabinet,
        Func<Task<Result<Tasting>>> plan,
        CancellationToken cancellationToken
    );

    void Remove(Tasting tasting);

    Task RemoveEveryTastingIn(CabinetId cabinet, CancellationToken cancellationToken);
}
