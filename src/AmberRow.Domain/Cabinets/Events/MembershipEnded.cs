namespace AmberRow.Domain.Cabinets.Events;

using AmberRow.Domain.Auth;

public sealed record MembershipEnded(CabinetId Cabinet, OwnerId Member) : IDomainEvent
{
    string IDomainEvent.Name => "cabinets.membership-ended";
}
