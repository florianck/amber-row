namespace AmberRow.Application.Tests.Testing;

using AmberRow.Domain;

public sealed class RecordedDomainEvents
{
    private readonly List<IDomainEvent> handled = [];
    private Exception? failure;

    public IReadOnlyList<IDomainEvent> Handled => handled;

    public void FailWith(Exception exception) => failure = exception;

    public void Record(IDomainEvent domainEvent)
    {
        if (failure is not null)
        {
            throw failure;
        }

        handled.Add(domainEvent);
    }

    public void Reset()
    {
        handled.Clear();
        failure = null;
    }
}
