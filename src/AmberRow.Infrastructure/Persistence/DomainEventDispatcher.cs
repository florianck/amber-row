namespace AmberRow.Infrastructure.Persistence;

using System.Reflection;
using AmberRow.Application;
using AmberRow.Domain;
using Microsoft.Extensions.DependencyInjection;

internal sealed class DomainEventDispatcher(IServiceProvider services)
{
    private const int MaxRounds = 8;

    private static readonly MethodInfo HandleOne = typeof(DomainEventDispatcher).GetMethod(
        nameof(HandleWithEveryHandler)
    ) ?? throw new InvalidOperationException("The dispatcher lost its generic handle method.");

    public async Task DispatchUntilNoneAreRaised(
        Func<IReadOnlyList<IDomainEvent>> takeRaised,
        CancellationToken cancellationToken
    )
    {
        for (var round = 0; round < MaxRounds; round++)
        {
            var raised = takeRaised();
            if (raised.Count == 0)
            {
                return;
            }

            foreach (var domainEvent in raised)
            {
                await Dispatch(domainEvent, cancellationToken);
            }
        }

        throw new InvalidOperationException(
            $"Handlers still raised domain events after {MaxRounds} rounds, so they probably trigger each other."
        );
    }

    public async Task HandleWithEveryHandler<TEvent>(
        TEvent domainEvent,
        CancellationToken cancellationToken
    )
        where TEvent : IDomainEvent
    {
        foreach (var handler in services.GetServices<IInTransactionHandler<TEvent>>())
        {
            await handler.Handle(domainEvent, cancellationToken);
        }
    }

    private Task Dispatch(IDomainEvent domainEvent, CancellationToken cancellationToken) =>
        HandleOne
            .MakeGenericMethod(domainEvent.GetType())
            .Invoke(this, [domainEvent, cancellationToken]) as Task
        ?? throw new InvalidOperationException($"No handling started for {domainEvent.Name}.");
}
