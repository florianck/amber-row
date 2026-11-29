namespace AmberRow.Architecture.Tests.Layers;

using AmberRow.Architecture.Tests.Testing;
using static ArchUnitNET.Fluent.ArchRuleDefinition;

public sealed class LayerTests
{
    public static TheoryData<string, string> ForbiddenDirections =>
        new()
        {
            { "Domain", "Application" },
            { "Domain", "Infrastructure" },
            { "Domain", "Api" },
            { "Application", "Infrastructure" },
            { "Application", "Api" },
            { "Infrastructure", "Api" },
        };

    [Theory]
    [MemberData(nameof(ForbiddenDirections))]
    public void Dependencies_point_inwards_from_Api_to_Infrastructure_to_Application_to_Domain(
        string layer,
        string outerLayer
    ) =>
        Types()
            .That()
            .ResideInNamespaceOrBelow($"AmberRow.{layer}")
            .Should()
            .NotDependOnAnyTypesThat()
            .ResideInNamespaceOrBelow($"AmberRow.{outerLayer}")
            .Because(
                $"Clean Architecture: {layer} must not know {outerLayer}. Define a port in the inner layer and implement it in the outer one."
            )
            .WithoutRequiringPositiveResults()
            .Check();

    [Fact]
    public void Only_Program_in_Api_uses_Infrastructure() =>
        Types()
            .That()
            .ResideInAssembly(AmberRowArchitecture.Api)
            .And()
            .DoNotHaveFullName("Program")
            .Should()
            .NotDependOnAnyTypesThat()
            .ResideInNamespaceOrBelow("AmberRow.Infrastructure")
            .Because(
                "endpoints talk to the Application feature class only; Program calls AddInfrastructure() and nothing else touches Infrastructure (ADR-0009)."
            )
            .Check();

    [Fact]
    public void Only_Infrastructure_uses_EF_Core() =>
        Types()
            .That()
            .DoNotResideInAssembly(AmberRowArchitecture.Infrastructure)
            .Should()
            .NotDependOnAnyTypesThat()
            .ResideInNamespaceOrBelow("Microsoft.EntityFrameworkCore")
            .Because(
                "EF Core lives only in Infrastructure behind repository and read ports; the DbContext is internal (ADR-0009)."
            )
            .Check();

    [Fact]
    public void No_mediator_library_is_used() =>
        Types()
            .Should()
            .NotDependOnAnyTypesThat()
            .ResideInNamespaceMatching(
                @"^(MediatR|Mediator|Wolverine|MassTransit|Paramore\.Brighter|DotNetCore\.CAP)(\..*)?$"
            )
            .Because(
                "endpoints call the feature class directly and domain events go through the hand-rolled dispatcher (ADR-0008, ADR-0009)."
            )
            .Check();
}
