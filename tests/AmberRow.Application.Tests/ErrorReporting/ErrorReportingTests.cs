namespace AmberRow.Application.Tests.ErrorReporting;

using AmberRow.Application.ErrorReporting;
using AmberRow.Application.Tests.Testing;
using Microsoft.Extensions.DependencyInjection;

public sealed class ErrorReportingTests(AmberRowTestHost host)
{
    [Fact]
    public async Task Gives_the_PWA_the_configured_settings()
    {
        await using var scope = host.Services.CreateAsyncScope();

        var settings = scope.ServiceProvider.GetRequiredService<ErrorReporting>().ForThePwa();

        Assert.Equal(AmberRowTestHost.ErrorReporting, settings);
    }
}
