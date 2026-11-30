namespace AmberRow.Domain;

public sealed class DomainEvents
{
    private readonly List<IDomainEvent> raised = [];

    public IReadOnlyList<IDomainEvent> Raised => raised;

    public IReadOnlyList<IDomainEvent> TakeAll()
    {
        IReadOnlyList<IDomainEvent> taken = [.. raised];
        raised.Clear();
        return taken;
    }

    internal void Raise(IDomainEvent domainEvent) => raised.Add(domainEvent);
}
