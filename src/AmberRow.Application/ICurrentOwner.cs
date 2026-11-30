namespace AmberRow.Application;

using AmberRow.Domain.Auth;

public interface ICurrentOwner
{
    OwnerId? Id { get; }
}
