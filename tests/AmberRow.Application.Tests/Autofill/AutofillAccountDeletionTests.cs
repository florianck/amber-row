namespace AmberRow.Application.Tests.Autofill;

using AmberRow.Application.Auth;
using AmberRow.Application.Autofill;
using AmberRow.Application.Bottles;
using AmberRow.Application.Tests.Testing;
using AmberRow.Domain;
using AmberRow.Domain.Autofill;
using Npgsql;

public sealed class AutofillAccountDeletionTests(AmberRowTestHost host) : IAsyncLifetime
{
    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    public async ValueTask InitializeAsync() => await host.ResetDatabase();

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task An_account_deleted_while_a_reading_fails_costs_the_Budget_nothing()
    {
        var florian = await new Club(host).RegisterFirstOwner("florian");
        host.SignIn(florian);
        var photo = (
            await host.Use<Bottles, Result<PhotoKey>>(bottles =>
                bottles.StorePhoto(TestPhotos.Jpeg(20, 20), Cancellation)
            )
        ).Succeeded();
        var answer = new TaskCompletionSource();
        host.LabelReader.FailsWhen(answer.Task);
        var suggesting = host.Use<Autofill, Result<AutofillSuggestion>>(autofill =>
            autofill.Suggest([photo], labelOnly: false, Cancellation)
        );
        await host.LabelReader.ReadsStarted(1);

        (
            await host.Use<Auth, Result>(auth =>
                auth.DeleteAccount(florian, new AccountDeletion("florian"), Cancellation)
            )
        ).Succeeded();
        answer.SetResult();

        Assert.Equal(AutofillErrors.ReadingFailed, (await suggesting).Failed());
        Assert.Equal(0, await CountedByTheBudget());
    }

    [Fact]
    public async Task A_deleted_account_leaves_no_Lookup_Allowance_behind()
    {
        var florian = await new Club(host).RegisterFirstOwner("florian");
        host.SignIn(florian);
        (
            await host.Use<Autofill, Result<ReservedLookup>>(autofill =>
                autofill.ReserveLookup(new LabelFacts("Lagavulin 16"), Cancellation)
            )
        ).Succeeded();

        (
            await host.Use<Auth, Result>(auth =>
                auth.DeleteAccount(florian, new AccountDeletion("florian"), Cancellation)
            )
        ).Succeeded();

        await using var connection = new NpgsqlConnection(host.ConnectionString);
        await connection.OpenAsync(Cancellation);
        await using var left = new NpgsqlCommand(
            "SELECT count(*)::int FROM lookup_allowances",
            connection
        );
        Assert.Equal(0, await left.ExecuteScalarAsync(Cancellation));
    }

    private async Task<int> CountedByTheBudget()
    {
        await using var connection = new NpgsqlConnection(host.ConnectionString);
        await connection.OpenAsync(Cancellation);
        await using var command = new NpgsqlCommand(
            "SELECT coalesce(sum(used), 0)::int FROM autofill_budgets",
            connection
        );
        return await command.ExecuteScalarAsync(Cancellation) is int counted
            ? counted
            : throw new InvalidOperationException("The sum of the Budgets is a number.");
    }
}
