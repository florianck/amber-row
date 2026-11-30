namespace AmberRow.Domain.Auth.Events;

public sealed record OwnerDeleted(OwnerId Owner) : IDomainEvent
{
    string IDomainEvent.Name => "auth.owner-deleted";
}
