namespace AmberRow.Application.Tests.Testing;

public sealed class FreshDatabase(AmberRowTestHost host) : IAsyncLifetime
{
    public ValueTask InitializeAsync() => new(host.ResetDatabase());

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;
}
