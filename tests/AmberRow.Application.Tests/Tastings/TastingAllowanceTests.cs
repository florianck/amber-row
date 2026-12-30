namespace AmberRow.Application.Tests.Tastings;

using AmberRow.Application.Auth;
using AmberRow.Application.Tastings;
using AmberRow.Application.Tests.Testing;
using AmberRow.Domain;
using AmberRow.Domain.Auth;
using AmberRow.Domain.Autofill;
using AmberRow.Domain.Tastings;
using Microsoft.Extensions.DependencyInjection;

public sealed class TastingAllowanceTests(AmberRowTestHost host) : IAsyncLifetime
{
    private const string Password = "correct horse battery";

    private static readonly CalendarMonth November = CalendarMonth.Of(new DateOnly(2026, 11, 1));

    private OwnerId? florian;

    private OwnerId Florian =>
        florian ?? throw new InvalidOperationException("Florian registers before each test.");

    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    public async ValueTask InitializeAsync()
    {
        await host.ResetDatabase();
        florian = await Register(auth =>
            auth.RegisterFirstOwner(
                new FirstOwnerRegistration("florian", Password, AmberRowTestHost.BootstrapCode),
                Cancellation
            )
        );
        host.SignIn(Florian);
    }

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task An_Owner_starts_the_month_with_the_whole_Allowance() =>
        Assert.Equal(new RemainingAllowance(2, 2, November), await Allowance());

    [Fact]
    public async Task A_reservation_leaves_one_less_until_it_is_released()
    {
        Assert.True((await Reserve(Florian)).IsSuccess);
        Assert.Equal(new RemainingAllowance(1, 2, November), await Allowance());

        await Repository(repository =>
            repository.GiveBack(
                Florian,
                November,
                (allowance, budget) => allowance.Release(budget),
                Cancellation
            )
        );

        Assert.Equal(new RemainingAllowance(2, 2, November), await Allowance());
    }

    [Fact]
    public async Task Two_concurrent_reservations_of_the_last_one_reserve_it_once()
    {
        Assert.True((await Reserve(Florian)).IsSuccess);

        var answers = await Task.WhenAll(Reserve(Florian), Reserve(Florian));

        var refused = Assert.Single(answers, answer => !answer.IsSuccess);
        Assert.Equal(TastingsErrors.AllowanceUsedUp, refused.Failed());
        Assert.Equal(0, (await Allowance()).Remaining);
    }

    [Fact]
    public async Task Concurrent_reservations_of_several_Owners_never_use_more_than_the_Budget()
    {
        var niko = await RegisterNiko();

        var answers = await Task.WhenAll(
            Reserve(Florian),
            Reserve(Florian),
            Reserve(niko),
            Reserve(niko)
        );

        var refused = Assert.Single(answers, answer => !answer.IsSuccess);
        Assert.Equal(TastingsErrors.BudgetUsedUp, refused.Failed());
    }

    [Fact]
    public async Task Tastings_and_Autofill_count_apart()
    {
        (await Reserve(Florian)).Succeeded();

        Assert.Equal(AmberRowTestHost.Allowance, (await AutofillAllowance()).Remaining);

        (
            await host.Use<IAllowanceAndBudgetRepository, Result<int>>(repository =>
                repository.Change(
                    Florian,
                    November,
                    (allowance, budget) => allowance.Reserve(new AutofillLimits(3, 5), budget),
                    Cancellation
                )
            )
        ).Succeeded();

        Assert.Equal(1, (await Allowance()).Remaining);
        Assert.Equal(2, (await AutofillAllowance()).Remaining);
    }

    [Fact]
    public async Task Deleting_the_account_removes_the_Allowances_but_not_what_the_Budget_counted()
    {
        var niko = await RegisterNiko();
        (await Reserve(niko)).Succeeded();
        (await Reserve(niko)).Succeeded();
        host.SignIn(niko);

        (
            await host.Use<Auth, Result>(auth =>
                auth.DeleteAccount(niko, new AccountDeletion("niko"), Cancellation)
            )
        ).Succeeded();

        Assert.Null(await StoredAllowance(niko));
        Assert.True((await Reserve(Florian)).IsSuccess);
        Assert.Equal(TastingsErrors.BudgetUsedUp, (await Reserve(Florian)).Failed());
    }

    private Task<Result<int>> Reserve(OwnerId owner) =>
        host.Use<ITastingAllowanceAndBudgetRepository, Result<int>>(repository =>
            repository.Change(
                owner,
                November,
                (allowance, budget) =>
                    allowance.Reserve(host.Services.GetRequiredService<TastingLimits>(), budget),
                Cancellation
            )
        );

    private async Task Repository(Func<ITastingAllowanceAndBudgetRepository, Task> use)
    {
        await using var scope = host.Services.CreateAsyncScope();
        await use(scope.ServiceProvider.GetRequiredService<ITastingAllowanceAndBudgetRepository>());
    }

    private Task<TastingAllowance?> StoredAllowance(OwnerId owner) =>
        host.Use<ITastingAllowanceAndBudgetRepository, TastingAllowance?>(repository =>
            repository.FindAllowance(owner, November, Cancellation)
        );

    private Task<RemainingAllowance> Allowance() =>
        host.Use<Application.Tastings.Tastings, RemainingAllowance>(tastings =>
            tastings.Allowance(Cancellation)
        );

    private Task<Application.Autofill.RemainingAllowance> AutofillAllowance() =>
        host.Use<Application.Autofill.Autofill, Application.Autofill.RemainingAllowance>(autofill =>
            autofill.Allowance(Cancellation)
        );

    private async Task<OwnerId> RegisterNiko()
    {
        var invitation = (
            await host.Use<Auth, Result<NewInvitation>>(auth => auth.Invite(Florian, Cancellation))
        ).Succeeded();
        return await Register(auth =>
            auth.RegisterInvitedOwner(
                new InvitedOwnerRegistration("niko", Password, invitation.Token.Value),
                Cancellation
            )
        );
    }

    private async Task<OwnerId> Register(Func<Auth, Task<Result<RegisteredOwner>>> registration) =>
        (await host.Use(registration)).Succeeded().Owner.Id;
}
