namespace AmberRow.Application.Tests.Autofill;

using AmberRow.Application.Autofill;
using AmberRow.Application.Tests.Testing;
using AmberRow.Domain;
using AmberRow.Domain.Autofill;
using Microsoft.Extensions.DependencyInjection;

public sealed class LookupTests(AmberRowTestHost host) : IAsyncLifetime
{
    private static readonly LabelFacts Lagavulin = new("Lagavulin 16");

    private static readonly Evidence[] Shop =
    [
        new(Address: "https://proof.example/lagavulin", Quote: "Quoted from the shop"),
    ];

    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    public async ValueTask InitializeAsync()
    {
        await host.ResetDatabase();
        host.SignIn(await new Club(host).RegisterFirstOwner("florian"));
    }

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task A_Lookup_signs_what_it_proved_and_counts_as_one_of_the_month()
    {
        host.BottleLookup.Answers(
            new Lookup(Found: true, new ProvenValues { Country = new("GB", Shop) })
        );

        var finished = (
            await LookUp((await Reserve(Lagavulin)).Succeeded(), Cancellation)
        ).Succeeded();

        Assert.True(finished.Lookup.Found);
        Assert.Equal(
            (9, 10, "2026-11"),
            (
                finished.Allowance.Remaining,
                finished.Allowance.Allowance,
                finished.Allowance.Month.ToString()
            )
        );
        var signed = Assert.Single(Opened(finished.Receipt));
        Assert.Equal((ProvableField.Country, "GB"), (signed.Field, signed.Value));
        Assert.Equal(ProofKind.Web, signed.Proof.Kind);
        Assert.Equal(new DateOnly(2026, 11, 29), signed.Proof.ReadOn);
        Assert.Equal(9, await Left());
    }

    [Fact]
    public async Task A_Lookup_that_finds_nothing_counts()
    {
        host.BottleLookup.Answers(new Lookup(Found: false, new ProvenValues()));

        (await LookUp((await Reserve(Lagavulin)).Succeeded(), Cancellation)).Succeeded();

        Assert.Equal(9, await Left());
    }

    [Fact]
    public async Task A_failed_Lookup_is_given_back()
    {
        host.BottleLookup.Answers(AutofillErrors.LookupFailed);

        var failed = await LookUp((await Reserve(Lagavulin)).Succeeded(), Cancellation);

        Assert.Equal(AutofillErrors.LookupFailed, failed.Failed());
        Assert.Equal(10, await Left());
    }

    [Fact]
    public async Task A_Lookup_that_breaks_is_given_back()
    {
        host.BottleLookup.Breaks();
        var reserved = (await Reserve(Lagavulin)).Succeeded();

        await Assert.ThrowsAsync<InvalidOperationException>(() => LookUp(reserved, Cancellation));

        Assert.Equal(10, await Left());
    }

    [Fact]
    public async Task An_abandoned_Lookup_counts()
    {
        host.BottleLookup.IsAbandoned();
        var reserved = (await Reserve(Lagavulin)).Succeeded();
        using var abandon = CancellationTokenSource.CreateLinkedTokenSource(Cancellation);
        var lookingUp = LookUp(reserved, abandon.Token);

        await abandon.CancelAsync();

        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => lookingUp);
        Assert.Equal(9, await Left());
    }

    [Fact]
    public async Task Invalid_facts_reserve_nothing()
    {
        var refused = await Reserve(new LabelFacts(" "));

        Assert.Equal(AutofillErrors.NameInvalid, refused.Failed());
        Assert.Equal(10, await Left());
    }

    [Fact]
    public async Task A_used_up_Allowance_reserves_nothing()
    {
        for (var lookup = 0; lookup < 10; lookup++)
        {
            (await Reserve(Lagavulin)).Succeeded();
        }

        var refused = await Reserve(Lagavulin);

        Assert.Equal(AutofillErrors.LookupAllowanceUsedUp, refused.Failed());
        Assert.Equal(0, await Left());
    }

    private Task<Result<ReservedLookup>> Reserve(LabelFacts facts) =>
        host.Use<Autofill, Result<ReservedLookup>>(autofill =>
            autofill.ReserveLookup(facts, Cancellation)
        );

    private Task<Result<FinishedLookup>> LookUp(
        ReservedLookup reserved,
        CancellationToken cancellationToken
    ) =>
        host.Use<Autofill, Result<FinishedLookup>>(autofill =>
            autofill.LookUp(reserved, _ => { }, cancellationToken)
        );

    private async Task<int> Left() =>
        (
            await host.Use<Autofill, RemainingAllowance>(autofill =>
                autofill.LookupsLeft(Cancellation)
            )
        ).Remaining;

    private IReadOnlyList<ProvenValue> Opened(string receipt) =>
        host.Services.GetRequiredService<IReceipts>().Open(receipt) ?? [];
}
