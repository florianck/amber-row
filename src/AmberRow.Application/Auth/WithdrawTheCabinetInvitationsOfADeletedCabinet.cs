namespace AmberRow.Application.Auth;

using AmberRow.Domain.Auth;
using AmberRow.Domain.Cabinets.Events;

internal sealed class WithdrawTheCabinetInvitationsOfADeletedCabinet(
    IInvitationRepository invitations,
    TimeProvider clock
) : IInTransactionHandler<CabinetDeleted>
{
    public async Task Handle(CabinetDeleted domainEvent, CancellationToken cancellationToken)
    {
        var now = clock.GetUtcNow();
        foreach (
            var invitation in await invitations.Into(
                domainEvent.Cabinet,
                sentBy: null,
                cancellationToken
            )
        )
        {
            invitation.WithdrawIfInto(domainEvent.Cabinet, now);
        }
    }
}
