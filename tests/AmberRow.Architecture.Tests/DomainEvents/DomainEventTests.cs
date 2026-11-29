namespace AmberRow.Architecture.Tests.DomainEvents;

using AmberRow.Architecture.Tests.Testing;
using static ArchUnitNET.Fluent.ArchRuleDefinition;

public sealed class DomainEventTests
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
            );

        Assert.True(
            !carried.Any(),
            "An event carries ids and values only, so persisting it later does not depend on an aggregate's shape (ADR-0008). Replace these with the id or the value:"
                + Environment.NewLine
                + string.Join(Environment.NewLine, carried)
        );
    }

    private static bool IsEventNamespace(string ns) =>
        ns.Split('.') is [AmberRowArchitecture.Root, "Domain", _, "Events"];
}
