namespace AmberRow.Application.Cabinets;

using AmberRow.Domain.Auth.Events;
using AmberRow.Domain.Cabinets;

internal sealed class AddTheAccepterAsMember(ICabinetRepository cabinets)
    : IInTransactionHandler<InvitationAccepted>
{
    public async Task Handle(InvitationAccepted domainEvent, CancellationToken cancellationToken)
    {
        if (domainEvent.Cabinet is not { } invitedInto)
        {
            return;
        }

        var cabinet = await cabinets.LockForMembershipChange(invitedInto, cancellationToken);
        var sender = domainEvent.Sender;
        if (
            cabinet is null
            || sender is null
            || cabinet.AddMember(sender.Value, domainEvent.Accepter).IsFailure(out _)
        )
        {
            throw new InvalidOperationException(
                "An open Cabinet Invitation always leads into an existing Cabinet its sender is a Member of."
            );
        }
    }
}
