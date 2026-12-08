namespace AmberRow.Application.Cabinets;

using AmberRow.Domain.Cabinets;

public interface ICabinetReader
{
    Task<IReadOnlyList<CabinetSummary>> All(CancellationToken cancellationToken);

    Task<CabinetSummary?> Find(CabinetId id, CancellationToken cancellationToken);

    Task<IReadOnlyList<CabinetMember>?> Members(CabinetId id, CancellationToken cancellationToken);
}
