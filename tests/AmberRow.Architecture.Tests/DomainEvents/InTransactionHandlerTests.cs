namespace AmberRow.Architecture.Tests.DomainEvents;

using AmberRow.Application;
using AmberRow.Architecture.Tests.Testing;
using Microsoft.Extensions.DependencyInjection;

public sealed class InTransactionHandlerTests
{
    private const string Persistence = "AmberRow.Infrastructure.Persistence";
    private const string Dispatcher = $"{Persistence}.DomainEventDispatcher";

    private static readonly string HandlerInterface = typeof(IInTransactionHandler<>).FullName
        ?? "";

    // The ports of ADR-0009 and the spec that leave the process: Claude, the photo store and the PDF renderer.
    private static readonly string[] ExternalPorts =
    [
        "ILabelReader",
        "IPhotoStore",
        "IPrintedMenuRenderer",
    ];

    [Fact]
    public void Handlers_are_internal_sealed_classes_of_the_reacting_feature_in_Application()
    {
        var misplaced = AmberRowArchitecture
            .Layers.SelectMany(layer => AmberRowArchitecture.OwnTypes(layer.Assembly))
            .Where(IsHandler)
            .Where(type =>
                type.IsPublic
                || !type.IsSealed
                || type.Assembly != AmberRowArchitecture.Application
                || AmberRowArchitecture.FeatureOf(type, "Application") is null
            )
            .Select(type => type.FullName);

        Assert.True(
            !misplaced.Any(),
            "A handler is internal sealed in AmberRow.Application.<ReactingFeature> (ADR-0008): "
                + string.Join(", ", misplaced)
        );
    }

    [Fact]
    public void AddApplication_registers_every_handler()
    {
        var registered = new ServiceCollection()
            .AddApplication()
            .Where(service =>
                service.ServiceType.IsGenericType && IsHandlerInterface(service.ServiceType)
            )
            .Select(service => service.ImplementationType)
            .ToHashSet();
        var missing = AmberRowArchitecture
            .OwnTypes(AmberRowArchitecture.Application)
            .Where(IsHandler)
            .Where(handler => !registered.Contains(handler))
            .Select(handler => handler.FullName);

        Assert.True(
            !missing.Any(),
            "The dispatcher finds a handler only through DI. Register it in AddApplication() as services.AddScoped<IInTransactionHandler<TheEvent>, TheHandler>(): "
                + string.Join(", ", missing)
        );
    }

    [Fact]
    public void In_transaction_handlers_make_no_external_calls()
    {
        var handlers = AmberRowArchitecture
            .OwnTypes(AmberRowArchitecture.Application)
            .Where(IsHandler)
            .Select(handler => handler.FullName)
            .ToHashSet(StringComparer.Ordinal);
        var external = AmberRowArchitecture
            .Dependencies()
            .Where(dependency =>
                handlers.Contains(dependency.Origin)
                && (
                    dependency.TargetNamespace.StartsWith("System.Net", StringComparison.Ordinal)
                    || ExternalPorts.Contains(dependency.TargetName)
                )
            );

        Assert.True(
            !external.Any(),
            "An in-transaction handler does database work only; an external or slow reaction needs the outbox first (ADR-0008):"
                + Environment.NewLine
                + string.Join(Environment.NewLine, external)
        );
    }

    [Fact]
    public void Only_the_save_path_in_Persistence_dispatches_events()
    {
        var handlers = AmberRowArchitecture
            .OwnTypes(AmberRowArchitecture.Application)
            .Where(IsHandler)
            .Select(handler => handler.FullName)
            .ToHashSet(StringComparer.Ordinal);
        var dispatching = AmberRowArchitecture
            .Dependencies()
            .Where(dependency =>
                (
                    dependency.Target == Dispatcher
                    && dependency.OriginNamespace != Persistence
                    && dependency.Origin != typeof(Infrastructure.InfrastructureServices).FullName
                )
                || (
                    dependency.Target.StartsWith(HandlerInterface, StringComparison.Ordinal)
                    && dependency.OriginNamespace != Persistence
                    && dependency.Origin != typeof(ApplicationServices).FullName
                    && !handlers.Contains(dependency.Origin)
                    && !dependency.Origin.StartsWith(HandlerInterface, StringComparison.Ordinal)
                )
            );

        Assert.True(
            !dispatching.Any(),
            "Events are dispatched by the DbContext's save, never called directly from a use case or an adapter (ADR-0008). Raise the event on the aggregate instead:"
                + Environment.NewLine
                + string.Join(Environment.NewLine, dispatching)
        );
    }

    private static bool IsHandler(Type type) =>
        type is { IsClass: true, IsAbstract: false }
        && type.GetInterfaces()
            .Any(implemented => implemented.IsGenericType && IsHandlerInterface(implemented));

    private static bool IsHandlerInterface(Type type) =>
        type.GetGenericTypeDefinition() == typeof(IInTransactionHandler<>);
}
