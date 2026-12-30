namespace AmberRow.Application.Tests.Testing;

using Npgsql;

internal sealed class HeldWrites : IAsyncDisposable
{
    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    private readonly NpgsqlConnection holder;
    private readonly NpgsqlConnection observer;
    private readonly NpgsqlTransaction transaction;

    private HeldWrites(
        NpgsqlConnection holder,
        NpgsqlConnection observer,
        NpgsqlTransaction transaction
    )
    {
        this.holder = holder;
        this.observer = observer;
        this.transaction = transaction;
    }

    public static async Task<HeldWrites> Begin(string connectionString)
    {
        var holding = new NpgsqlConnection(connectionString);
        await holding.OpenAsync(Cancellation);
        var observing = new NpgsqlConnection(connectionString);
        await observing.OpenAsync(Cancellation);
        return new(holding, observing, await holding.BeginTransactionAsync(Cancellation));
    }

    public Task LockAgainstWrites() =>
        Execute(new NpgsqlCommand("LOCK TABLE tastings, drams IN SHARE MODE", holder, transaction));

    public Task DeleteEveryTasting() =>
        Execute(new NpgsqlCommand("DELETE FROM tastings", holder, transaction));

    public Task LockEveryTasting() =>
        Execute(new NpgsqlCommand("SELECT 1 FROM tastings FOR UPDATE", holder, transaction));

    public Task DeleteBottle(Guid bottle)
    {
        var delete = new NpgsqlCommand(
            "DELETE FROM bottles WHERE id = @bottle",
            holder,
            transaction
        );
        delete.Parameters.AddWithValue("bottle", bottle);
        return Execute(delete);
    }

    public async Task UntilBlocked(int sessions, Task writer)
    {
        using var deadline = CancellationTokenSource.CreateLinkedTokenSource(Cancellation);
        deadline.CancelAfter(TimeSpan.FromSeconds(30));
        await using var command = new NpgsqlCommand(
            """
            SELECT count(*) FROM pg_stat_activity
            WHERE datname = current_database() AND wait_event_type = 'Lock'
            """,
            observer
        );
        while (
            await command.ExecuteScalarAsync(deadline.Token) is long blocked && blocked < sessions
        )
        {
            if (writer.IsCompleted)
            {
                await writer;
                Assert.Fail("The writer finished without waiting for a lock.");
            }

            await Task.Delay(TimeSpan.FromMilliseconds(10), deadline.Token);
        }
    }

    private static async Task Execute(NpgsqlCommand command)
    {
        await using (command)
        {
            await command.ExecuteNonQueryAsync(Cancellation);
        }
    }

    public Task Commit() => transaction.CommitAsync(Cancellation);

    public async ValueTask DisposeAsync()
    {
        await transaction.DisposeAsync();
        await holder.DisposeAsync();
        await observer.DisposeAsync();
    }
}
