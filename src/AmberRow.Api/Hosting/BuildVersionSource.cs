namespace AmberRow.Api.Hosting;

using System.Reflection;
using AmberRow.Application;

internal static class BuildVersionSource
{
    public static IServiceCollection AddBuildVersion(this IServiceCollection services) =>
        services.AddSingleton(
            new BuildVersion(
                typeof(BuildVersionSource)
                    .Assembly.GetCustomAttribute<AssemblyInformationalVersionAttribute>()!
                    .InformationalVersion
            )
        );
}
