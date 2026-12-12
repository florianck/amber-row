namespace AmberRow.Domain.Auth.Events;

using AmberRow.Domain.Cabinets;

public sealed record InvitationAccepted(
    InvitationId Invitation,
    OwnerId? Sender,
    OwnerId Accepter,
    CabinetId? Cabinet
) : IDomainEvent
{
    string IDomainEvent.Name => "auth.invitation-accepted";
}
