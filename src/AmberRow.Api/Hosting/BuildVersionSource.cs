namespace AmberRow.Api.Hosting;

using System.Reflection;
using AmberRow.Application;

internal static class BuildVersionSource
{
    public static IServiceCollection AddBuildVersion(this IServiceCollection services) =>
        services.AddSingleton(
            new BuildVersion(
                typeof(BuildVersionSource)
                    .Assembly.GetCustomAttribute<AssemblyInformationalVersionAttribute>()
                    ?.InformationalVersion
                    ?? throw new InvalidOperationException(
                        "The Api assembly has no informational version; the SDK sets it from <Version>."
                    )
            )
        );
}
