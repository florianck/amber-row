namespace AmberRow.Application;

using AmberRow.Domain;

public interface IInTransactionHandler<in TEvent>
    where TEvent : IDomainEvent
{
    Task Handle(TEvent domainEvent, CancellationToken cancellationToken);
}
