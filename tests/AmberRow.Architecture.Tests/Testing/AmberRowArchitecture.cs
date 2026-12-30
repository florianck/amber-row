namespace AmberRow.Architecture.Tests.Testing;

using System.Collections.Immutable;
using System.Reflection;
using AmberRow.Application;
using AmberRow.Infrastructure;
using ArchUnitNET.Fluent;
using ArchLoader = ArchUnitNET.Loader.ArchLoader;

internal static class AmberRowArchitecture
{
    public const string Root = "AmberRow";

    public static readonly Assembly Domain = Assembly.Load(new AssemblyName("AmberRow.Domain"));
    public static readonly Assembly Application = typeof(ApplicationServices).Assembly;
    public static readonly Assembly Infrastructure = typeof(InfrastructureServices).Assembly;
    public static readonly Assembly Api = typeof(Program).Assembly;

    public static readonly ImmutableArray<Layer> Layers =
    [
        new("Domain", Domain, Shared: []),
        new("Application", Application, Shared: []),
        new("Infrastructure", Infrastructure, Shared: ["Claude", "Persistence", "Photos"]),
        new("Api", Api, Shared: ["Crawlers", "Hosting", "Photos", "Problems"]),
    ];

    public static readonly ArchUnitNET.Domain.Architecture Loaded = new ArchLoader()
        .LoadAssemblies(Domain, Application, Infrastructure, Api)
        .Build();

    public static ImmutableSortedSet<string> Features { get; } =
    [.. OwnTypes(Application).Select(type => FeatureOf(type, "Application")).OfType<string>()];

    public static IEnumerable<Type> OwnTypes(Assembly assembly) =>
        assembly
            .GetTypes()
            .Where(type =>
                type.Namespace?.StartsWith(Root, StringComparison.Ordinal) == true
                && !type.Name.Contains('<', StringComparison.Ordinal)
                && !type.IsNested
            );

    public static string? FeatureOf(Type type, string layer)
    {
        var segments = (type.Namespace ?? "").Split('.');
        return
            segments is [Root, var owner, var feature, ..]
            && string.Equals(owner, layer, StringComparison.Ordinal)
            ? feature
            : null;
    }

    public static IEnumerable<Dependency> Dependencies() =>
        Loaded
            .Types.SelectMany(origin => origin.Dependencies)
            // ArchUnitNET loads compiler-generated types such as <PrivateImplementationDetails> without a namespace.
            .Where(dependency =>
                dependency.Origin.Namespace is not null && dependency.Target.Namespace is not null
            )
            .Select(dependency => new Dependency(
                dependency.Origin.Namespace.FullName,
                dependency.Origin.FullName,
                dependency.Target.Namespace.FullName,
                dependency.Target.Name,
                dependency.Target.FullName
            ))
            .Distinct();

    public static void Check(this IArchRule rule)
    {
        var violations = rule.Evaluate(Loaded)
            .Where(result => !result.Passed)
            .Select(result => result.Description)
            .ToList();
        Assert.True(
            violations.Count == 0,
            $"{rule.Description}{Environment.NewLine}{string.Join(Environment.NewLine, violations)}"
        );
    }
}
