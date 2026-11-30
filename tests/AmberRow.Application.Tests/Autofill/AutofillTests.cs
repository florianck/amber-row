namespace AmberRow.Application.Tests.Autofill;

using AmberRow.Application.Auth;
using AmberRow.Application.Autofill;
using AmberRow.Application.Bottles;
using AmberRow.Application.Cabinets;
using AmberRow.Application.Tests.Testing;
using AmberRow.Domain;
using AmberRow.Domain.Auth;
using AmberRow.Domain.Autofill;
using AmberRow.Domain.Cabinets;
using Microsoft.Extensions.DependencyInjection;

public sealed class AutofillTests(AmberRowTestHost host) : IAsyncLifetime
{
    private const string Password = "correct horse battery";

    private static readonly byte[] Jpeg = [0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 0x4A, 0x46];

    private static readonly LabelReading Lagavulin = new()
    {
        Recognised = true,
        Name = new("Lagavulin 16", FieldSource.Label),
        SpiritCategory = new(SpiritCategory.Whisky, FieldSource.Label),
        Region = new("Islay", FieldSource.ModelKnowledge),
        AgeInYears = new(16, FieldSource.Label),
        AlcoholByVolume = new(43m, FieldSource.Label),
    };

    private static readonly AutofillMonth November = AutofillMonth.Of(new DateOnly(2026, 11, 1));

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
        Assert.Equal(new RemainingAllowance(3, 3, November), await Allowance());

    [Fact]
    public async Task Autofill_reads_the_stored_photo_and_returns_the_reading_and_what_is_left()
    {
        host.LabelReader.AnswersWith(Lagavulin);
        var photo = await StorePhoto();

        var suggestion = (await Suggest(photo)).Succeeded();

        Assert.Equal(Lagavulin, suggestion.Reading);
        Assert.Equal(new RemainingAllowance(2, 3, November), suggestion.Allowance);
        Assert.Equal(Jpeg, Assert.Single(host.LabelReader.Read).Bytes.ToArray());
        Assert.Equal("image/jpeg", Assert.Single(host.LabelReader.Read).MediaType);
        Assert.Equal(new RemainingAllowance(2, 3, November), await Allowance());
    }

    [Fact]
    public async Task An_answer_that_recognised_nothing_still_counts()
    {
        host.LabelReader.AnswersWith(LabelReading.NothingRecognised);
        var photo = await StorePhoto();

        var suggestion = (await Suggest(photo)).Succeeded();

        Assert.False(suggestion.Reading.Recognised);
        Assert.Equal(2, (await Allowance()).Remaining);
    }

    [Fact]
    public async Task A_used_up_Allowance_refuses_Autofill_without_reading_the_label()
    {
        host.LabelReader.AnswersWith(Lagavulin);
        var photo = await StorePhoto();
        for (var used = 0; used < AmberRowTestHost.Allowance; used++)
        {
            (await Suggest(photo)).Succeeded();
        }

        Assert.Equal(AutofillErrors.AllowanceUsedUp, (await Suggest(photo)).Failed());

        Assert.Equal(AmberRowTestHost.Allowance, host.LabelReader.Read.Count);
        Assert.Equal(new RemainingAllowance(0, 3, November), await Allowance());
    }

    [Fact]
    public async Task A_failed_reading_gives_the_Allowance_back()
    {
        host.LabelReader.Fails();
        var photo = await StorePhoto();

        Assert.Equal(AutofillErrors.ReadingFailed, (await Suggest(photo)).Failed());

        Assert.Equal(AmberRowTestHost.Allowance, (await Allowance()).Remaining);
    }

    [Fact]
    public async Task A_crashing_reader_gives_the_Allowance_back()
    {
        host.LabelReader.Throws(new HttpRequestException("Claude is unreachable."));
        var photo = await StorePhoto();

        await Assert.ThrowsAsync<HttpRequestException>(() => Suggest(photo));

        Assert.Equal(AmberRowTestHost.Allowance, (await Allowance()).Remaining);
    }

    [Fact]
    public async Task Concurrent_Autofills_never_use_more_than_the_Allowance()
    {
        var release = new TaskCompletionSource();
        host.LabelReader.AnswersWhen(release.Task, Lagavulin);
        var photo = await StorePhoto();

        var running = Enumerable.Range(0, 6).Select(_ => Suggest(photo)).ToList();
        await Task.Delay(TimeSpan.FromMilliseconds(500), Cancellation);
        release.SetResult();
        var answers = await Task.WhenAll(running);

        Assert.Equal(AmberRowTestHost.Allowance, answers.Count(answer => answer.IsSuccess));
        Assert.All(answers.Where(answer => !answer.IsSuccess), answer =>
            Assert.Equal(AutofillErrors.AllowanceUsedUp, answer.Failed())
        );
        Assert.Equal(0, (await Allowance()).Remaining);
    }

    [Fact]
    public async Task Concurrent_failures_give_every_reservation_back()
    {
        var release = new TaskCompletionSource();
        host.LabelReader.AnswersWhen(release.Task, Lagavulin);
        var photo = await StorePhoto();
        var succeeding = Suggest(photo);
        await Task.Delay(TimeSpan.FromMilliseconds(300), Cancellation);
        host.LabelReader.Fails();

        Assert.Equal(AutofillErrors.ReadingFailed, (await Suggest(photo)).Failed());
        release.SetResult();
        (await succeeding).Succeeded();

        Assert.Equal(2, (await Allowance()).Remaining);
    }

    [Fact]
    public async Task The_Allowance_starts_again_at_midnight_on_the_first_in_Berlin()
    {
        host.LabelReader.AnswersWith(Lagavulin);
        var photo = await StorePhoto();
        host.Clock.SetTo(new DateTimeOffset(2026, 11, 30, 22, 59, 0, TimeSpan.Zero));
        for (var used = 0; used < AmberRowTestHost.Allowance; used++)
        {
            (await Suggest(photo)).Succeeded();
        }

        Assert.Equal(AutofillErrors.AllowanceUsedUp, (await Suggest(photo)).Failed());

        host.Clock.SetTo(new DateTimeOffset(2026, 11, 30, 23, 0, 0, TimeSpan.Zero));
        var december = AutofillMonth.Of(new DateOnly(2026, 12, 1));
        Assert.Equal(new RemainingAllowance(3, 3, december), await Allowance());
        Assert.Equal(
            new RemainingAllowance(2, 3, december),
            (await Suggest(photo)).Succeeded().Allowance
        );
    }

    [Fact]
    public async Task Each_Owner_has_their_own_Allowance()
    {
        host.LabelReader.AnswersWith(Lagavulin);
        var photo = await StorePhoto();
        for (var used = 0; used < AmberRowTestHost.Allowance; used++)
        {
            (await Suggest(photo)).Succeeded();
        }

        host.SignIn(await RegisterNiko());

        Assert.Equal(AmberRowTestHost.Allowance, (await Allowance()).Remaining);
        Assert.Equal(2, (await Suggest(photo)).Succeeded().Allowance.Remaining);
    }

    [Fact]
    public async Task A_used_up_Budget_refuses_an_Owner_with_Allowance_left()
    {
        host.LabelReader.AnswersWith(Lagavulin);
        var photo = await StorePhoto();
        await UseUpTheAllowance(photo);
        host.SignIn(await RegisterNiko());
        await Suggest(photo, times: AmberRowTestHost.Budget - AmberRowTestHost.Allowance);

        Assert.Equal(AutofillErrors.BudgetUsedUp, (await Suggest(photo)).Failed());

        Assert.Equal(AmberRowTestHost.Budget, host.LabelReader.Read.Count);
        Assert.Equal(1, (await Allowance()).Remaining);
    }

    [Fact]
    public async Task Concurrent_Autofills_of_several_Owners_never_use_more_than_the_Budget()
    {
        var release = new TaskCompletionSource();
        host.LabelReader.AnswersWhen(release.Task, Lagavulin);
        var photo = await StorePhoto();
        var niko = await RegisterNiko();

        // Suggest reads the signed-in Owner before its first await, so each call keeps its Owner.
        var running = Enumerable
            .Range(0, AmberRowTestHost.Allowance)
            .Select(_ => Suggest(photo))
            .ToList();
        host.SignIn(niko);
        running.AddRange(
            Enumerable.Range(0, AmberRowTestHost.Allowance).Select(_ => Suggest(photo))
        );
        await Task.Delay(TimeSpan.FromMilliseconds(500), Cancellation);
        release.SetResult();
        var answers = await Task.WhenAll(running);

        Assert.Equal(AmberRowTestHost.Budget, answers.Count(answer => answer.IsSuccess));
        Assert.Equal(
            AutofillErrors.BudgetUsedUp,
            Assert.Single(answers, answer => !answer.IsSuccess).Failed()
        );
        Assert.Equal(AmberRowTestHost.Budget, host.LabelReader.Read.Count);
    }

    [Fact]
    public async Task A_failed_reading_gives_the_Budget_back()
    {
        var photo = await StorePhoto();
        host.LabelReader.Fails();
        (await Suggest(photo)).Failed();
        host.LabelReader.Throws(new HttpRequestException("Claude is unreachable."));
        await Assert.ThrowsAsync<HttpRequestException>(() => Suggest(photo));
        host.LabelReader.AnswersWith(Lagavulin);
        await UseUpTheAllowance(photo);
        host.SignIn(await RegisterNiko());

        await Suggest(photo, times: AmberRowTestHost.Budget - AmberRowTestHost.Allowance);

        Assert.Equal(AutofillErrors.BudgetUsedUp, (await Suggest(photo)).Failed());
    }

    [Fact]
    public async Task Autofills_of_a_deleted_Owner_stay_counted_against_the_Budget()
    {
        host.LabelReader.AnswersWith(Lagavulin);
        var photo = await StorePhoto();
        var niko = await RegisterNiko();
        host.SignIn(niko);
        await UseUpTheAllowance(photo);
        (
            await host.Use<Auth, Result>(auth =>
                auth.DeleteAccount(niko, new AccountDeletion("niko"), Cancellation)
            )
        ).Succeeded();
        host.SignIn(Florian);

        await Suggest(photo, times: AmberRowTestHost.Budget - AmberRowTestHost.Allowance);

        Assert.Equal(AutofillErrors.BudgetUsedUp, (await Suggest(photo)).Failed());
        Assert.Equal(1, (await Allowance()).Remaining);
    }

    [Fact]
    public async Task The_Budget_starts_again_at_midnight_on_the_first_in_Berlin()
    {
        host.LabelReader.AnswersWith(Lagavulin);
        var photo = await StorePhoto();
        host.Clock.SetTo(new DateTimeOffset(2026, 11, 30, 22, 59, 0, TimeSpan.Zero));
        await UseUpTheAllowance(photo);
        var niko = await RegisterNiko();
        host.SignIn(niko);
        await Suggest(photo, times: AmberRowTestHost.Budget - AmberRowTestHost.Allowance);
        Assert.Equal(AutofillErrors.BudgetUsedUp, (await Suggest(photo)).Failed());

        host.Clock.SetTo(new DateTimeOffset(2026, 11, 30, 23, 0, 0, TimeSpan.Zero));

        await UseUpTheAllowance(photo);
        host.SignIn(Florian);
        await Suggest(photo, times: AmberRowTestHost.Budget - AmberRowTestHost.Allowance);
        Assert.Equal(AutofillErrors.BudgetUsedUp, (await Suggest(photo)).Failed());
    }

    [Fact]
    public async Task Reserving_and_releasing_commit_nothing_else_the_request_has_pending()
    {
        host.LabelReader.AnswersWith(Lagavulin);
        var photo = await StorePhoto();
        await using (var request = host.Services.CreateAsyncScope())
        {
            var services = request.ServiceProvider;
            services
                .GetRequiredService<ICabinetRepository>()
                .Add(Cabinet.Create(Florian, "Pending").Match(created => created, Unexpected));

            (
                await services
                    .GetRequiredService<Application.Autofill.Autofill>()
                    .Suggest(photo, Cancellation)
            ).Succeeded();
        }

        Assert.Empty(
            await host.Use<Cabinets, IReadOnlyList<CabinetSummary>>(cabinets =>
                cabinets.All(Cancellation)
            )
        );
    }

    [Fact]
    public async Task A_photo_that_was_never_stored_is_refused_without_spending()
    {
        Assert.Equal(PhotoErrors.NotFound, (await Suggest(PhotoKey.NewRandom())).Failed());

        Assert.Empty(host.LabelReader.Read);
        Assert.Equal(AmberRowTestHost.Allowance, (await Allowance()).Remaining);
    }

    private Task<Result<AutofillSuggestion>> Suggest(PhotoKey photo) =>
        host.Use<Application.Autofill.Autofill, Result<AutofillSuggestion>>(autofill =>
            autofill.Suggest(photo, Cancellation)
        );

    private async Task Suggest(PhotoKey photo, int times)
    {
        for (var used = 0; used < times; used++)
        {
            (await Suggest(photo)).Succeeded();
        }
    }

    private Task UseUpTheAllowance(PhotoKey photo) =>
        Suggest(photo, times: AmberRowTestHost.Allowance);

    private Task<RemainingAllowance> Allowance() =>
        host.Use<Application.Autofill.Autofill, RemainingAllowance>(autofill =>
            autofill.Allowance(Cancellation)
        );

    private async Task<PhotoKey> StorePhoto() =>
        (
            await host.Use<Bottles, Result<PhotoKey>>(bottles =>
                bottles.StorePhoto(Jpeg, Cancellation)
            )
        ).Succeeded();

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

    private static Cabinet Unexpected(Error error) =>
        throw new InvalidOperationException(error.Code);
}
