namespace AmberRow.Application.Tests.Auth;

using AmberRow.Application.Autofill;
using AmberRow.Application.Bottles;
using AmberRow.Application.Cabinets;
using AmberRow.Application.Tests.Testing;
using AmberRow.Domain;
using AmberRow.Domain.Auth;
using AmberRow.Domain.Autofill;
using AmberRow.Domain.Cabinets;
using AmberRow.Domain.Cabinets.Events;
using Npgsql;

public sealed class SharedCabinetAccountDeletionTests(AmberRowTestHost host) : IAsyncLifetime
{
    private readonly Club club = new(host);

    private OwnerId florian;
    private OwnerId niko;
    private CabinetId home;

    public async ValueTask InitializeAsync()
    {
        await host.ResetDatabase();
        florian = await club.RegisterFirstOwner("florian");
        niko = await club.RegisterInvited(florian, "niko");
        home = await club.CreateCabinet(florian, "Zuhause");
        await club.Join(florian, home, niko);
    }

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task A_shared_Cabinet_stays_with_the_other_Member_and_every_Bottle()
    {
        var florians = (await club.AddBottle(florian, home, "Lagavulin 16")).Succeeded().Id;
        var nikos = (await club.AddBottle(niko, home, "Talisker 10")).Succeeded().Id;
        var nikosOwn = await club.CreateCabinet(niko, "Büro");
        var inNikosOwn = (await club.AddBottle(niko, nikosOwn, "Hennessy VSOP")).Succeeded().Id;
        var invitation = (await club.InviteInto(niko, home)).Succeeded();
        await UseAutofill(niko);
        host.DomainEvents.Reset();

        (await club.DeleteAccount(niko, "niko")).Succeeded();

        Assert.Equal([new CabinetSummary(home, "Zuhause")], await club.CabinetsOf(florian));
        Assert.Equal(
            [new MemberSummary(florian, "florian", IsYou: true)],
            (await club.Members(florian, home)).Succeeded()
        );
        Assert.Equivalent(
            new[] { florians, nikos },
            (await club.BottlesIn(florian, home)).Succeeded().Select(bottle => bottle.Id)
        );
        Assert.Contains(new CabinetDeleted(nikosOwn), host.DomainEvents.Handled);
        Assert.DoesNotContain(new CabinetDeleted(home), host.DomainEvents.Handled);
        var stored = await EverythingStored();
        Assert.DoesNotContain(niko.Value.ToString(), stored, StringComparison.Ordinal);
        Assert.DoesNotContain(nikosOwn.Value.ToString(), stored, StringComparison.Ordinal);
        Assert.DoesNotContain(inNikosOwn.Value.ToString(), stored, StringComparison.Ordinal);
        Assert.DoesNotContain(invitation.Id.Value.ToString(), stored, StringComparison.Ordinal);
    }

    [Fact]
    public async Task A_Cabinet_whose_last_Member_deleted_their_account_goes_with_its_Bottles()
    {
        var nikosOwn = await club.CreateCabinet(niko, "Büro");
        var hennessy = (await club.AddBottle(niko, nikosOwn, "Hennessy VSOP")).Succeeded().Id;

        (await club.DeleteAccount(niko, "niko")).Succeeded();
        (await club.DeleteAccount(florian, "florian")).Succeeded();

        var stored = await EverythingStored();
        Assert.DoesNotContain(home.Value.ToString(), stored, StringComparison.Ordinal);
        Assert.DoesNotContain(nikosOwn.Value.ToString(), stored, StringComparison.Ordinal);
        Assert.DoesNotContain(hennessy.Value.ToString(), stored, StringComparison.Ordinal);
    }

    [Fact]
    public async Task Two_Members_deleting_their_accounts_at_once_leave_no_Cabinet_without_Members()
    {
        (await club.AddBottle(niko, home, "Talisker 10")).Succeeded();

        await Task.WhenAll(
            DeleteConcurrently(florian, "florian"),
            DeleteConcurrently(niko, "niko")
        );

        await using var connection = new NpgsqlConnection(host.ConnectionString);
        await connection.OpenAsync(Cancellation);
        await using var command = new NpgsqlCommand(
            """
            SELECT
                (SELECT count(*) FROM cabinets),
                (SELECT count(*) FROM cabinets WHERE id NOT IN (SELECT cabinet_id FROM cabinet_members)),
                (SELECT count(*) FROM bottles)
            """,
            connection
        );
        await using var reader = await command.ExecuteReaderAsync(Cancellation);
        Assert.True(await reader.ReadAsync(Cancellation));
        Assert.Equal((0L, 0L, 0L), (reader.GetInt64(0), reader.GetInt64(1), reader.GetInt64(2)));
    }

    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    private async Task DeleteConcurrently(OwnerId owner, string username)
    {
        await Task.Yield();
        host.CurrentOwner.SignInWithinThisFlow(owner);
        (await club.DeleteAccount(owner, username)).Succeeded();
    }

    private async Task UseAutofill(OwnerId owner)
    {
        host.SignIn(owner);
        host.LabelReader.AnswersWith(LabelReading.NothingRecognised);
        var photo = (
            await host.Use<Bottles, Result<PhotoKey>>(bottles =>
                bottles.StorePhoto(TestPhotos.Jpeg(30, 60), Cancellation)
            )
        ).Succeeded();
        (
            await host.Use<Autofill, Result<AutofillSuggestion>>(autofill =>
                autofill.Suggest([photo], labelOnly: false, Cancellation)
            )
        ).Succeeded();
    }

    private async Task<string> EverythingStored()
    {
        await using var connection = new NpgsqlConnection(host.ConnectionString);
        await connection.OpenAsync(Cancellation);
        await using var command = new NpgsqlCommand(
            """
            SELECT string_agg(
                query_to_xml(format('SELECT * FROM %I', tablename), true, false, '')::text,
                E'\n'
            )
            FROM pg_tables
            WHERE schemaname = 'public'
            """,
            connection
        );
        return (string?)await command.ExecuteScalarAsync(Cancellation) ?? "";
    }
}
