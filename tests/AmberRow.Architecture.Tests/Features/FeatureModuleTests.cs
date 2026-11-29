namespace AmberRow.Architecture.Tests.Features;

using AmberRow.Architecture.Tests.Testing;

public sealed class FeatureModuleTests
{
    [Fact]
    public void Each_feature_exposes_exactly_one_public_concrete_Application_class_named_after_it()
    {
        var violations = AmberRowArchitecture
            .Features.Select(feature =>
                (
                    Feature: feature,
                    Classes: AmberRowArchitecture
                        .Application.GetExportedTypes()
                        .Where(type =>
                            AmberRowArchitecture.FeatureOf(type, "Application") == feature
                            && type.IsConcreteClass()
                            && !type.IsRecord()
                        )
                        .Select(type => type.Name)
                        .ToList()
                )
            )
            .Where(found => found.Classes is not [var only] || only != found.Feature)
            .Select(found =>
                $"Feature '{found.Feature}' exposes [{string.Join(", ", found.Classes)}] instead of exactly 'AmberRow.Application.{found.Feature}.{found.Feature}'."
            );

        Assert.True(
            !violations.Any(),
            "Each feature has one public concrete class with its use cases as methods and no interface for it (ADR-0009). "
                + "Make every other class internal; results and commands may be public records."
                + Environment.NewLine
                + string.Join(Environment.NewLine, violations)
        );
    }

    [Fact]
    public void Application_exposes_only_feature_classes_records_ports_and_its_registration()
    {
        var exposed = AmberRowArchitecture
            .Application.GetExportedTypes()
            .Where(type =>
                !(
                    type.IsRecord()
                    || type.IsInterface
                    || (
                        type.IsStatic()
                        && type.Namespace == AmberRowArchitecture.Application.GetName().Name
                    )
                    || AmberRowArchitecture.FeatureOf(type, "Application") == type.Name
                )
            )
            .Select(type => type.FullName);

        Assert.True(
            !exposed.Any(),
            "Everything in Application except the feature classes, their records, the ports and AddApplication() is internal (ADR-0009). Make these internal: "
                + string.Join(", ", exposed)
        );
    }

    [Fact]
    public void Feature_namespaces_have_the_same_names_in_every_project()
    {
        var strays = AmberRowArchitecture.Layers.SelectMany(layer =>
            AmberRowArchitecture
                .OwnTypes(layer.Assembly)
                .Select(type =>
                    (Type: type, Feature: AmberRowArchitecture.FeatureOf(type, layer.Name))
                )
                .Where(found =>
                    found.Feature is not null
                    && !AmberRowArchitecture.Features.Contains(found.Feature)
                    && !layer.Shared.Contains(found.Feature, StringComparer.Ordinal)
                )
                .Select(found => found.Type.FullName)
        );

        Assert.True(
            !strays.Any(),
            $"A namespace below a layer is a feature named as in Application ({string.Join(", ", AmberRowArchitecture.Features)}) or one of the layer's shared namespaces (ADR-0009). "
                + "Rename the namespace to its feature, or add the feature class in Application first: "
                + string.Join(", ", strays)
        );
    }

    [Fact]
    public void A_feature_reaches_another_feature_only_through_its_domain_events_and_ids()
    {
        var reachingIn = AmberRowArchitecture
            .Dependencies()
            .Where(dependency =>
                FeatureOf(dependency.OriginNamespace) is { } feature
                && FeatureOf(dependency.TargetNamespace) is { } other
                && feature != other
                && !(
                    dependency.TargetNamespace == $"AmberRow.Domain.{other}.Events"
                    || (
                        dependency.TargetNamespace.StartsWith(
                            $"AmberRow.Domain.{other}",
                            StringComparison.Ordinal
                        ) && dependency.TargetName.EndsWith("Id", StringComparison.Ordinal)
                    )
                )
            );

        Assert.True(
            !reachingIn.Any(),
            "A feature sees another feature only through that feature's domain events and id types (ADR-0009). "
                + "React to its event, or read what you need through a port of your own feature:"
                + Environment.NewLine
                + string.Join(Environment.NewLine, reachingIn)
        );
    }

    private static string? FeatureOf(string ns) =>
        ns.Split('.') is [AmberRowArchitecture.Root, _, var feature, ..]
        && AmberRowArchitecture.Features.Contains(feature)
            ? feature
            : null;
}
