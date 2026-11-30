namespace AmberRow.Domain.Auth;

using AmberRow.Domain.Auth.Events;

public sealed class Owner(OwnerId id, string username) : IHasDomainEvents
{
    public OwnerId Id { get; } = id;

    public string Username { get; } = username;

    public DomainEvents DomainEvents { get; } = new();

    public Result Delete(string typedUsername)
    {
        if (typedUsername != Username)
        {
            return AuthErrors.DeletionNotConfirmed;
        }

        DomainEvents.Raise(new OwnerDeleted(Id));
        return Result.Success;
    }
}
