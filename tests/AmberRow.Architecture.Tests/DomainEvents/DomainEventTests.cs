namespace AmberRow.Architecture.Tests.DomainEvents;

using System.Runtime.CompilerServices;
using System.Text.RegularExpressions;
using AmberRow.Architecture.Tests.Testing;
using AmberRow.Domain;
using static ArchUnitNET.Fluent.ArchRuleDefinition;

public sealed partial class DomainEventTests
{
    private const string EventNamespaces = @"^AmberRow\.Domain\.\w+\.Events$";

    [Fact]
    public void Domain_events_are_public_sealed_records() =>
        Classes()
            .That()
            .ResideInNamespaceMatching(EventNamespaces)
            .Should()
            .BePublic()
            .AndShould()
            .BeSealed()
            .AndShould()
            .BeRecord()
            .Because(
                "an event is an immutable fact other features react to, so it is a public sealed record (ADR-0008)."
            )
            .WithoutRequiringPositiveResults()
            .Check();

    [Fact]
    public void Domain_events_are_exactly_the_IDomainEvents_and_live_in_their_features_Events_namespace()
    {
        var misplaced = AmberRowArchitecture
            .Layers.SelectMany(layer => AmberRowArchitecture.OwnTypes(layer.Assembly))
            .Where(type =>
                type.IsAssignableTo(typeof(IDomainEvent)) != IsEventNamespace(type.Namespace)
                && !type.IsInterface
            )
            .Select(type => type.FullName);

        Assert.True(
            !misplaced.Any(),
            "An event is an IDomainEvent in AmberRow.Domain.<Feature>.Events, and that namespace holds nothing else (ADR-0008). Move or fix: "
                + string.Join(", ", misplaced)
        );
    }

    [Fact]
    public void Every_domain_event_has_a_unique_stable_name_in_its_features_namespace()
    {
        var named = Events()
            .Select(type =>
                (
                    Event: type,
                    Feature: type.Namespace?.Split('.')[2] ?? "",
                    ((IDomainEvent)RuntimeHelpers.GetUninitializedObject(type)).Name
                )
            )
            .ToList();
        var wrong = named
            .Where(found =>
                !StableName().IsMatch(found.Name)
                || !found.Name.StartsWith($"{found.Feature}.", StringComparison.OrdinalIgnoreCase)
                || named.Count(other => other.Name == found.Name) > 1
            )
            .Select(found => $"{found.Event.FullName}: '{found.Name}'");

        Assert.True(
            !wrong.Any(),
            "An event's Name is '<feature>.<kebab-case-fact>', unique, and never changes, so a persisted event never depends on CLR names (ADR-0008): "
                + string.Join(", ", wrong)
        );
    }

    [Fact]
    public void Domain_events_carry_ids_and_values_never_aggregates()
    {
        var carried = AmberRowArchitecture
            .Dependencies()
            .Where(dependency =>
                IsEventNamespace(dependency.OriginNamespace)
                && dependency.TargetNamespace.StartsWith(
                    "AmberRow.Domain",
                    StringComparison.Ordinal
                )
                && !IsEventNamespace(dependency.TargetNamespace)
                && !dependency.TargetName.EndsWith("Id", StringComparison.Ordinal)
                && dependency.Target != typeof(IDomainEvent).FullName
            );

        Assert.True(
            !carried.Any(),
            "An event carries ids and values only, so persisting it later does not depend on an aggregate's shape (ADR-0008). Replace these with the id or the value:"
                + Environment.NewLine
                + string.Join(Environment.NewLine, carried)
        );
    }

    private static IEnumerable<Type> Events() =>
        AmberRowArchitecture
            .OwnTypes(AmberRowArchitecture.Domain)
            .Where(type => type.IsAssignableTo(typeof(IDomainEvent)) && !type.IsInterface);

    private static bool IsEventNamespace(string? ns) =>
        (ns ?? "").Split('.') is [AmberRowArchitecture.Root, "Domain", _, "Events"];

    [GeneratedRegex(
        "^[a-z]+\\.[a-z]+(-[a-z]+)*$",
        RegexOptions.ExplicitCapture,
        matchTimeoutMilliseconds: 100
    )]
    private static partial Regex StableName();
}
