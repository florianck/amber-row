namespace AmberRow.Api.Hosting;

using System.Reflection;
using AmberRow.Application;

internal static class BuildVersionSource
{
    public static BuildVersion Current { get; } =
        new(
            typeof(BuildVersionSource)
                .Assembly.GetCustomAttribute<AssemblyInformationalVersionAttribute>()
                ?.InformationalVersion
                ?? throw new InvalidOperationException(
                    "The Api assembly has no informational version; the SDK sets it from <Version>."
                )
        );

    public static IServiceCollection AddBuildVersion(this IServiceCollection services) =>
        services.AddSingleton(Current);
}
