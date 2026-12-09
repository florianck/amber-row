namespace AmberRow.Application.Tests.Bottles;

using System.Net;
using AmberRow.Application.Auth;
using AmberRow.Application.Bottles;
using AmberRow.Application.Cabinets;
using AmberRow.Application.Tests.Testing;
using AmberRow.Domain;
using AmberRow.Domain.Auth;
using AmberRow.Domain.Bottles;

public sealed class PhotoSweepTests(AmberRowTestHost host) : IAsyncLifetime
{
    private const string Password = "correct horse battery";

    private static readonly byte[] Jpeg = [0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 0x4A, 0x46];

    private OwnerId? florian;

    private OwnerId Florian =>
        florian ?? throw new InvalidOperationException("Florian registers before each test.");

    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    public async ValueTask InitializeAsync()
    {
        await host.ResetDatabase();
        await host.EmptyPhotoBucket();
        florian = (
            await host.Use<Auth, Result<RegisteredOwner>>(auth =>
                auth.RegisterFirstOwner(
                    new FirstOwnerRegistration("florian", Password, AmberRowTestHost.BootstrapCode),
                    Cancellation
                )
            )
        )
            .Succeeded()
            .Owner.Id;
        host.SignIn(Florian);
    }

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task An_unreferenced_photo_older_than_a_day_is_deleted()
    {
        var abandoned = await Store();

        var swept = await SweepMoreThanADayLater();

        Assert.Equal(new PhotoSweepReport(Kept: 0, Deleted: 1), swept);
        Assert.False(await IsInTheStore(abandoned));
    }

    [Fact]
    public async Task An_unreferenced_photo_up_to_a_day_old_is_kept_for_a_Bottle_still_being_added()
    {
        var beforeTheUpload = TimeProvider.System.GetUtcNow();
        var uploaded = await Store();
        host.Clock.SetTo(beforeTheUpload + TimeSpan.FromDays(1) - TimeSpan.FromMinutes(1));

        var swept = await Sweep();

        Assert.Equal(new PhotoSweepReport(Kept: 1, Deleted: 0), swept);
        Assert.True(await IsInTheStore(uploaded));
    }

    [Fact]
    public async Task An_object_not_named_like_a_photo_key_is_left_alone()
    {
        const string foreign = "backups/not-a-photo.txt";
        await host.PutIntoThePhotoBucket(foreign);

        var swept = await SweepMoreThanADayLater();

        Assert.Equal(new PhotoSweepReport(Kept: 0, Deleted: 0), swept);
        using var browser = new HttpClient();
        using var loaded = await browser.GetAsync(
            new Uri(host.PhotoBucketAddress, foreign),
            Cancellation
        );
        Assert.Equal(HttpStatusCode.OK, loaded.StatusCode);
    }

    [Fact]
    public async Task A_photo_any_Owners_Bottle_references_is_kept_however_old()
    {
        var florians = await Store();
        await AddABottle(florians);
        host.SignIn(await RegisterNiko());
        var nikos = await Store();
        await AddABottle(nikos);

        var swept = await SweepMoreThanADayLater();

        Assert.Equal(new PhotoSweepReport(Kept: 2, Deleted: 0), swept);
        Assert.True(await IsInTheStore(florians));
        Assert.True(await IsInTheStore(nikos));
    }

    [Fact]
    public async Task Every_photo_of_a_Bottle_is_kept_however_old_not_only_its_Main_Photo()
    {
        var front = await Store();
        var bottle = await AddABottle(front);
        var back = await Store();
        var detail = await Store();
        foreach (var further in (PhotoKey[])[back, detail])
        {
            (
                await host.Use<Bottles, Result<BottleDetails>>(bottles =>
                    bottles.AddPhoto(bottle, further, Cancellation)
                )
            ).Succeeded();
        }

        var swept = await SweepMoreThanADayLater();

        Assert.Equal(new PhotoSweepReport(Kept: 3, Deleted: 0), swept);
        Assert.True(await IsInTheStore(back));
        Assert.True(await IsInTheStore(detail));
    }

    [Fact]
    public async Task The_photos_of_deleted_Bottles_and_accounts_and_removed_photos_are_swept()
    {
        var removed = await Store();
        var kept = await AddABottle(removed);
        var stays = await Store();
        (
            await host.Use<Bottles, Result<BottleDetails>>(bottles =>
                bottles.AddPhoto(kept, stays, Cancellation)
            )
        ).Succeeded();
        (
            await host.Use<Bottles, Result<BottleDetails>>(bottles =>
                bottles.RemovePhoto(kept, removed, Cancellation)
            )
        ).Succeeded();
        var ofADeletedBottle = await Store();
        var deleted = await AddABottle(ofADeletedBottle);
        (
            await host.Use<Bottles, Result>(bottles => bottles.Delete(deleted, Cancellation))
        ).Succeeded();
        var niko = await RegisterNiko();
        host.SignIn(niko);
        var ofADeletedAccount = await Store();
        await AddABottle(ofADeletedAccount);
        (
            await host.Use<Auth, Result>(auth =>
                auth.DeleteAccount(niko, new AccountDeletion("niko"), Cancellation)
            )
        ).Succeeded();

        var swept = await SweepMoreThanADayLater();

        Assert.Equal(new PhotoSweepReport(Kept: 1, Deleted: 3), swept);
        Assert.True(await IsInTheStore(stays));
        Assert.False(await IsInTheStore(removed));
        Assert.False(await IsInTheStore(ofADeletedBottle));
        Assert.False(await IsInTheStore(ofADeletedAccount));
    }

    [Fact]
    public async Task A_replaced_photo_is_swept_and_the_photo_that_replaced_it_kept()
    {
        var uncropped = await Store();
        var bottle = await AddABottle(uncropped);
        var cropped = await Store();
        (
            await host.Use<Bottles, Result<BottleDetails>>(bottles =>
                bottles.ReplacePhoto(bottle, uncropped, cropped, Cancellation)
            )
        ).Succeeded();

        var swept = await SweepMoreThanADayLater();

        Assert.Equal(new PhotoSweepReport(Kept: 1, Deleted: 1), swept);
        Assert.True(await IsInTheStore(cropped));
        Assert.False(await IsInTheStore(uncropped));
    }

    private async Task<PhotoKey> Store() =>
        (
            await host.Use<Bottles, Result<PhotoKey>>(bottles =>
                bottles.StorePhoto(Jpeg, Cancellation)
            )
        ).Succeeded();

    private async Task<BottleId> AddABottle(PhotoKey photo)
    {
        var cabinet = (
            await host.Use<Cabinets, Result<CabinetSummary>>(cabinets =>
                cabinets.Create(new NewCabinet("Zuhause"), Cancellation)
            )
        )
            .Succeeded()
            .Id;
        return (
            await host.Use<Bottles, Result<BottleDetails>>(bottles =>
                bottles.Add(
                    cabinet,
                    new BottleDraft
                    {
                        Name = "Metaxa 12 Stars",
                        SpiritCategory = SpiritCategory.BrandyAndCognac,
                        Photos = [photo],
                    },
                    Cancellation
                )
            )
        )
            .Succeeded()
            .Id;
    }

    private async Task<OwnerId> RegisterNiko()
    {
        var invitation = (
            await host.Use<Auth, Result<NewInvitation>>(auth => auth.Invite(Florian, Cancellation))
        ).Succeeded();
        return (
            await host.Use<Auth, Result<RegisteredOwner>>(auth =>
                auth.RegisterInvitedOwner(
                    new InvitedOwnerRegistration("niko", Password, invitation.Token.Value),
                    Cancellation
                )
            )
        )
            .Succeeded()
            .Owner.Id;
    }

    // RustFS stamps an object with the real time it was stored, so the faked clock is set relative to that.
    private Task<PhotoSweepReport> SweepMoreThanADayLater()
    {
        host.Clock.SetTo(
            TimeProvider.System.GetUtcNow() + TimeSpan.FromDays(1) + TimeSpan.FromSeconds(1)
        );
        return Sweep();
    }

    private Task<PhotoSweepReport> Sweep()
    {
        host.SignOut();
        return host.Use<Bottles, PhotoSweepReport>(bottles => bottles.SweepPhotos(Cancellation));
    }

    private async Task<bool> IsInTheStore(PhotoKey key)
    {
        using var browser = new HttpClient();
        using var loaded = await browser.GetAsync(
            new Uri(host.PhotoBucketAddress, key.Value),
            Cancellation
        );
        Assert.Contains(
            loaded.StatusCode,
            (HttpStatusCode[])[HttpStatusCode.OK, HttpStatusCode.NotFound]
        );
        return loaded.StatusCode == HttpStatusCode.OK;
    }
}
