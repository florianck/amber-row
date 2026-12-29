namespace AmberRow.Application.Cabinets;

using AmberRow.Domain;
using AmberRow.Domain.Auth;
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
        if (
            Cabinet
                .Create(SignedInOwner(), cabinet.Name)
                .IsFailure(out var invalid, out var created)
        )
        {
            return invalid;
        }

        cabinets.Add(created);
        await unitOfWork.SaveChanges(cancellationToken);
        return new CabinetSummary(created.Id, created.Name.Value);
    }

    public async Task<Result<CabinetSummary>> Rename(
        CabinetId id,
        CabinetRename rename,
        CancellationToken cancellationToken
    )
    {
        if (await cabinets.Find(id, cancellationToken) is not { } cabinet)
        {
            return CabinetsErrors.NotFound;
        }

        if (cabinet.Rename(rename.Name).IsFailure(out var invalid))
        {
            return invalid;
        }

        await unitOfWork.SaveChanges(cancellationToken);
        return new CabinetSummary(cabinet.Id, cabinet.Name.Value);
    }

    public Task<Result> Delete(CabinetId id, CancellationToken cancellationToken)
    {
        var signedIn = SignedInOwner();
        return cabinets.ChangeMembership(
            id,
            found =>
            {
                if (found is not { } cabinet)
                {
                    return CabinetsErrors.NotFound;
                }

                if (cabinet.Delete(signedIn).IsFailure(out var refused))
                {
                    return refused;
                }

                cabinets.Remove(cabinet);
                return Result.Success;
            },
            cancellationToken
        );
    }

    public Task<IReadOnlyList<CabinetSummary>> All(CancellationToken cancellationToken) =>
        reader.All(cancellationToken);

    public async Task<Result<CabinetSummary>> Find(
        CabinetId id,
        CancellationToken cancellationToken
    ) => await reader.Find(id, cancellationToken) is { } found ? found : CabinetsErrors.NotFound;

    public async Task<Result<MemberSummary[]>> Members(
        CabinetId id,
        CancellationToken cancellationToken
    )
    {
        if (await reader.Members(id, cancellationToken) is not { } members)
        {
            return CabinetsErrors.NotFound;
        }

        var you = SignedInOwner();
        MemberSummary[] listed =
        [
            .. members.Select(member => new MemberSummary(
                member.Owner,
                member.Username,
                member.Owner == you
            )),
        ];
        return listed;
    }

    public Task<Result> EndMembership(
        CabinetId id,
        OwnerId member,
        CancellationToken cancellationToken
    )
    {
        var endedBy = SignedInOwner();
        return cabinets.ChangeMembership(
            id,
            cabinet => cabinet?.EndMembership(endedBy, member) ?? CabinetsErrors.NotFound,
            cancellationToken
        );
    }

    private OwnerId SignedInOwner() =>
        currentOwner.Id
        ?? throw new InvalidOperationException("Only a signed-in Owner works with Cabinets.");
}
