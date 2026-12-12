namespace AmberRow.Domain.Cabinets;

using AmberRow.Domain.Auth;
using AmberRow.Domain.Cabinets.Events;

public sealed class Cabinet : IHasDomainEvents
{
    private readonly List<Member> members = [];

    private Cabinet(CabinetId id, CabinetName name)
    {
        Id = id;
        Name = name;
    }

    public CabinetId Id { get; private set; }

    public CabinetName Name { get; private set; }

    public IReadOnlyList<Member> Members => members;

    public bool IsDeleted { get; private set; }

    public DomainEvents DomainEvents { get; } = new();

    public static Result<Cabinet> Create(OwnerId creator, string name)
    {
        if (CabinetName.Create(name).IsFailure(out var invalid, out var valid))
        {
            return invalid;
        }

        var cabinet = new Cabinet(CabinetId.NewRandom(), valid);
        cabinet.members.Add(new Member(creator));
        return cabinet;
    }

    public bool HasMember(OwnerId owner) => members.Exists(member => member.Owner == owner);

    public Result Rename(string name)
    {
        if (CabinetName.Create(name).IsFailure(out var invalid, out var valid))
        {
            return invalid;
        }

        Name = valid;
        return Result.Success;
    }

    public Result AddMember(OwnerId invitedBy, OwnerId newMember)
    {
        if (!HasMember(invitedBy))
        {
            return CabinetsErrors.NotFound;
        }

        if (!HasMember(newMember))
        {
            members.Add(new Member(newMember));
        }

        return Result.Success;
    }

    public Result EndMembership(OwnerId endedBy, OwnerId member)
    {
        if (!HasMember(endedBy) || !HasMember(member))
        {
            return CabinetsErrors.NotFound;
        }

        if (IsLastMember(member))
        {
            return CabinetsErrors.LastMember;
        }

        Remove(member);
        return Result.Success;
    }

    public void LoseDeletedOwner(OwnerId deleted)
    {
        if (!HasMember(deleted))
        {
            return;
        }

        if (IsLastMember(deleted))
        {
            MarkDeleted();
        }
        else
        {
            Remove(deleted);
        }
    }

    public Result Delete(OwnerId deletedBy)
    {
        if (!HasMember(deletedBy))
        {
            return CabinetsErrors.NotFound;
        }

        MarkDeleted();
        return Result.Success;
    }

    private void Remove(OwnerId member)
    {
        members.RemoveAll(existing => existing.Owner == member);
        DomainEvents.Raise(new MembershipEnded(Id, member));
    }

    private void MarkDeleted()
    {
        IsDeleted = true;
        DomainEvents.Raise(new CabinetDeleted(Id));
    }

    private bool IsLastMember(OwnerId owner) => members is [var only] && only.Owner == owner;
}
