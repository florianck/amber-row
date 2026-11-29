namespace AmberRow.Application.Tests.Status;

using AmberRow.Application.Status;
using AmberRow.Application.Tests.Testing;
using Microsoft.Extensions.DependencyInjection;

public sealed class StatusTests(AmberRowTestHost host) : IClassFixture<FreshDatabase>
{
    [Fact]
    public async Task Reports_the_running_build_version()
    {
        var report = await Read();

        Assert.Equal(AmberRowTestHost.BuildVersion, report.Version);
    }

    [Fact]
    public async Task Reports_the_newest_migration_applied_to_the_database_as_the_schema()
    {
        var report = await Read();

        Assert.Matches(@"^\d{14}_\w+$", report.Schema);
    }

    private async Task<StatusReport> Read()
    {
        await using var scope = host.Services.CreateAsyncScope();
        var status = scope.ServiceProvider.GetRequiredService<Status>();
        return await status.Read(TestContext.Current.CancellationToken);
    }
}
