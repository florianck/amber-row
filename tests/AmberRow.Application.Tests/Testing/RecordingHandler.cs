namespace AmberRow.Application.Tests.Testing;

using AmberRow.Domain;

public sealed class RecordingHandler<TEvent>(RecordedDomainEvents recorded)
    : IInTransactionHandler<TEvent>
    where TEvent : IDomainEvent
{
    public Task Handle(TEvent domainEvent, CancellationToken cancellationToken)
    {
        recorded.Record(domainEvent);
        return Task.CompletedTask;
    }
}
