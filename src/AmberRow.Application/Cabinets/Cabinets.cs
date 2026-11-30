namespace AmberRow.Application.Cabinets;

using AmberRow.Domain;
using AmberRow.Domain.Cabinets;

public sealed class Cabinets(
    ICabinetRepository cabinets,
    ICabinetReader reader,
    IUnitOfWork unitOfWork,
    ICurrentOwner currentOwner
)
{
    public async Task<Result<CabinetSummary>> Create(
        NewCabinet cabinet,
        CancellationToken cancellationToken
    )
    {
        var owner = currentOwner.Id
            ?? throw new InvalidOperationException("Only a signed-in Owner creates a Cabinet.");
        if (Cabinet.Create(owner, cabinet.Name).IsFailure(out var invalid, out var created))
        {
            return invalid;
        }

        cabinets.Add(created);
        await unitOfWork.SaveChanges(cancellationToken);
        return new CabinetSummary(created.Id, created.Name.Value);
    }

    public Task<IReadOnlyList<CabinetSummary>> All(CancellationToken cancellationToken) =>
        reader.All(cancellationToken);

    public async Task<Result<CabinetSummary>> Find(
        CabinetId id,
        CancellationToken cancellationToken
    ) => await reader.Find(id, cancellationToken) is { } found ? found : CabinetsErrors.NotFound;
}
