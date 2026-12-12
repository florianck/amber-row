namespace AmberRow.Application.Auth;

using AmberRow.Domain.Auth;
using AmberRow.Domain.Cabinets.Events;

internal sealed class WithdrawTheCabinetInvitationsOfAnEndedMembership(
    IInvitationRepository invitations,
    TimeProvider clock
) : IInTransactionHandler<MembershipEnded>
{
    public async Task Handle(MembershipEnded domainEvent, CancellationToken cancellationToken)
    {
        var now = clock.GetUtcNow();
        foreach (
            var invitation in await invitations.Into(
                domainEvent.Cabinet,
                domainEvent.Member,
                cancellationToken
            )
        )
        {
            invitation.WithdrawIfInto(domainEvent.Cabinet, now);
        }
    }
}
