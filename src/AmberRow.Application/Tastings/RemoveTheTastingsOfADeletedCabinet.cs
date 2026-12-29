namespace AmberRow.Application.Tastings;

using AmberRow.Domain.Cabinets.Events;
using AmberRow.Domain.Tastings;

internal sealed class RemoveTheTastingsOfADeletedCabinet(ITastingRepository tastings)
    : IInTransactionHandler<CabinetDeleted>
{
    public Task Handle(CabinetDeleted domainEvent, CancellationToken cancellationToken) =>
        tastings.RemoveEveryTastingIn(domainEvent.Cabinet, cancellationToken);
}
