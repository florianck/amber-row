namespace AmberRow.Application.Tests.Bottles;

using AmberRow.Application.Auth;
using AmberRow.Application.Bottles;
using AmberRow.Application.Cabinets;
using AmberRow.Application.Tests.Testing;
using AmberRow.Domain;
using AmberRow.Domain.Auth;
using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;

public sealed class PhotoReplacementTests(AmberRowTestHost host) : IAsyncLifetime
{
    private const string Password = "correct horse battery";

    private static readonly byte[] Jpeg = [0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 0x4A, 0x46];

    private OwnerId? florian;
    private CabinetId? home;

    private OwnerId Florian =>
        florian ?? throw new InvalidOperationException("Florian registers before each test.");

    private CabinetId Home =>
        home ?? throw new InvalidOperationException("Florian's Cabinet exists before each test.");

    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    public async ValueTask InitializeAsync()
    {
        await host.ResetDatabase();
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
        home = (
            await host.Use<Cabinets, Result<CabinetSummary>>(cabinets =>
                cabinets.Create(new NewCabinet("Zuhause"), Cancellation)
            )
        )
            .Succeeded()
            .Id;
    }

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task A_replaced_Main_Photo_is_replaced_by_the_new_key_which_stays_the_Main_Photo()
    {
        var (bottle, (front, back, detail)) = await ABottleWithThreePhotos();
        var cropped = await StoredPhoto();

        var replaced = (await ReplacePhoto(bottle, front, cropped)).Succeeded();

        Assert.Equal(cropped, replaced.MainPhoto);
        Assert.Equal([cropped, back, detail], replaced.Photos);
        Assert.Equal([cropped, back, detail], (await Find(bottle)).Succeeded().Photos);
        Assert.Equal(cropped, Assert.Single((await InHome()).Succeeded()).MainPhoto);
    }

    [Fact]
    public async Task A_replaced_further_photo_keeps_its_place_among_the_others()
    {
        var (bottle, (front, back, detail)) = await ABottleWithThreePhotos();
        var cropped = await StoredPhoto();

        var replaced = (await ReplacePhoto(bottle, back, cropped)).Succeeded();

        Assert.Equal(front, replaced.MainPhoto);
        Assert.Equal([front, cropped, detail], replaced.Photos);
        Assert.Equal([front, cropped, detail], (await Find(bottle)).Succeeded().Photos);
    }

    [Fact]
    public async Task Replacing_a_photo_the_Bottle_does_not_have_is_refused()
    {
        var (bottle, photos) = await ABottleWithThreePhotos();

        var refused = (
            await ReplacePhoto(bottle, await StoredPhoto(), await StoredPhoto())
        ).Failed();

        Assert.Equal(("photos.not-found", ErrorKind.NotFound), (refused.Code, refused.Kind));
        Assert.Equal(photos.All, (await Find(bottle)).Succeeded().Photos);
    }

    [Fact]
    public async Task Replacing_a_photo_by_a_key_that_is_not_in_the_photo_store_is_refused()
    {
        var (bottle, photos) = await ABottleWithThreePhotos();

        var refused = (await ReplacePhoto(bottle, photos.Back, PhotoKey.NewRandom())).Failed();

        Assert.Equal(("photos.not-found", ErrorKind.NotFound), (refused.Code, refused.Kind));
        Assert.Equal(photos.All, (await Find(bottle)).Succeeded().Photos);
    }

    [Fact]
    public async Task Replacing_a_photo_by_a_key_the_Bottle_already_has_is_refused()
    {
        var (bottle, (front, back, detail)) = await ABottleWithThreePhotos();

        var byAnother = (await ReplacePhoto(bottle, front, detail)).Failed();
        var byItself = (await ReplacePhoto(bottle, back, back)).Failed();

        Assert.Equal(("photos.key-reused", ErrorKind.Invalid), (byAnother.Code, byAnother.Kind));
        Assert.Equal("photos.key-reused", byItself.Code);
        Assert.Equal([front, back, detail], (await Find(bottle)).Succeeded().Photos);
    }

    private sealed record ThreePhotos(PhotoKey Front, PhotoKey Back, PhotoKey Detail)
    {
        public IReadOnlyList<PhotoKey> All => [Front, Back, Detail];
    }

    private async Task<(BottleId Bottle, ThreePhotos Photos)> ABottleWithThreePhotos()
    {
        var photos = new ThreePhotos(await StoredPhoto(), await StoredPhoto(), await StoredPhoto());
        var bottle = (await Add(photos.Front)).Succeeded().Id;
        (await AddPhoto(bottle, photos.Back)).Succeeded();
        (await AddPhoto(bottle, photos.Detail)).Succeeded();
        return (bottle, photos);
    }

    private async Task<PhotoKey> StoredPhoto() => (await Store(Jpeg)).Succeeded();

    private Task<Result<PhotoKey>> Store(byte[] upload) =>
        host.Use<Bottles, Result<PhotoKey>>(bottles => bottles.StorePhoto(upload, Cancellation));

    private Task<Result<BottleDetails>> Add(PhotoKey? photo) =>
        Add(photo is null ? [] : [photo], mainPhoto: null);

    private Task<Result<BottleDetails>> Add(IReadOnlyList<PhotoKey> photos, PhotoKey? mainPhoto) =>
        host.Use<Bottles, Result<BottleDetails>>(bottles =>
            bottles.Add(
                Home,
                new BottleDraft
                {
                    Name = "Metaxa 12 Stars",
                    SpiritCategory = SpiritCategory.BrandyAndCognac,
                    Photos = photos,
                    MainPhoto = mainPhoto,
                },
                Cancellation
            )
        );

    private Task<Result<BottleDetails>> AddPhoto(BottleId bottle, PhotoKey photo) =>
        host.Use<Bottles, Result<BottleDetails>>(bottles =>
            bottles.AddPhoto(bottle, photo, Cancellation)
        );

    private Task<Result<BottleDetails>> ReplacePhoto(
        BottleId bottle,
        PhotoKey photo,
        PhotoKey replacement
    ) =>
        host.Use<Bottles, Result<BottleDetails>>(bottles =>
            bottles.ReplacePhoto(bottle, photo, replacement, Cancellation)
        );

    private Task<Result<BottleDetails>> Find(BottleId bottle) =>
        host.Use<Bottles, Result<BottleDetails>>(bottles => bottles.Find(bottle, Cancellation));

    private Task<Result<BottleSummary[]>> InHome() =>
        host.Use<Bottles, Result<BottleSummary[]>>(bottles =>
            bottles.InCabinet(Home, Cancellation)
        );
}
