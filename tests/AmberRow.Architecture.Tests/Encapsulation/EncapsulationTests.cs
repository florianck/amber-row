namespace AmberRow.Architecture.Tests.Encapsulation;

using AmberRow.Architecture.Tests.Testing;

public sealed class EncapsulationTests
{
    private const string MigrationsNamespace = "AmberRow.Infrastructure.Persistence.Migrations";

    [Fact]
    public void Infrastructure_exposes_only_its_registration()
    {
        var exposed = AmberRowArchitecture
            .Infrastructure.GetExportedTypes()
            .Where(type =>
                type.Namespace != MigrationsNamespace
                && type.FullName != "AmberRow.Infrastructure.InfrastructureServices"
            )
            .Select(type => type.FullName);

        Assert.True(
            !exposed.Any(),
            "Infrastructure is reached only through AddInfrastructure(); adapters implement Application and Domain ports and stay internal (ADR-0009). Make these internal: "
                + string.Join(", ", exposed)
        );
    }

    [Fact]
    public void Api_exposes_only_Program()
    {
        var exposed = AmberRowArchitecture
            .Api.GetExportedTypes()
            .Where(type => type.FullName != "Program")
            .Select(type => type.FullName);

        Assert.True(
            !exposed.Any(),
            "Api is an application, not a library: only Program is public, for WebApplicationFactory. Make these internal: "
                + string.Join(", ", exposed)
        );
    }

    [Fact]
    public void No_project_opens_its_internals_to_another()
    {
        var opened = AmberRowArchitecture
            .Layers.Where(layer =>
                layer.Assembly.CustomAttributes.Any(attribute =>
                    attribute.AttributeType.FullName
                    == "System.Runtime.CompilerServices.InternalsVisibleToAttribute"
                )
            )
            .Select(layer => layer.Name);

        Assert.True(
            !opened.Any(),
            "Tests reach a project only through its public interface (ADR-0009). Remove the assembly attribute that opens internals from: "
                + string.Join(", ", opened)
        );
    }

    [Fact]
    public void Concrete_classes_are_sealed_or_static()
    {
        var open = AmberRowArchitecture
            .Layers.SelectMany(layer => AmberRowArchitecture.OwnTypes(layer.Assembly))
            .Where(type =>
                type.IsConcreteClass() && !type.IsSealed && type.Namespace != MigrationsNamespace
            )
            .Select(type => type.FullName);

        Assert.True(
            !open.Any(),
            "Behaviour is composed, not inherited: seal these classes, or make a shared base abstract: "
                + string.Join(", ", open)
        );
    }
}
