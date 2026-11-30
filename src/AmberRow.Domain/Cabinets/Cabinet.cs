namespace AmberRow.Domain.Cabinets;

using AmberRow.Domain.Auth;
using AmberRow.Domain.Cabinets.Events;

public sealed class Cabinet : IHasDomainEvents
{
    private Cabinet(CabinetId id, OwnerId owner, CabinetName name)
    {
        Id = id;
        Owner = owner;
        Name = name;
    }

    public CabinetId Id { get; private set; }

    public OwnerId Owner { get; private set; }

    public CabinetName Name { get; private set; }

    public DomainEvents DomainEvents { get; } = new();

    public static Result<Cabinet> Create(OwnerId owner, string name) =>
        CabinetName
            .Create(name)
            .Match<Result<Cabinet>>(
                valid => new Cabinet(CabinetId.NewRandom(), owner, valid),
                invalid => invalid
            );

    public Result Rename(string name)
    {
        if (CabinetName.Create(name).IsFailure(out var invalid, out var valid))
        {
            return invalid;
        }

        Name = valid;
        return Result.Success;
    }

    public void Delete() => DomainEvents.Raise(new CabinetDeleted(Id));
}
