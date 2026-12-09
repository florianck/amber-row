namespace AmberRow.Application.Tests.Bottles;

using System.Net;
using AmberRow.Application.Auth;
using AmberRow.Application.Bottles;
using AmberRow.Application.Cabinets;
using AmberRow.Application.Tests.Testing;
using AmberRow.Domain;
using AmberRow.Domain.Auth;
using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;

public sealed class BottlePhotoTests(AmberRowTestHost host) : IAsyncLifetime
{
    private const string Password = "correct horse battery";

    private static readonly byte[] Jpeg = [0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 0x4A, 0x46];

    private static readonly byte[] Png =
    [
        0x89,
        0x50,
        0x4E,
        0x47,
        0x0D,
        0x0A,
        0x1A,
        0x0A,
        0x00,
        0x00,
    ];

    private static readonly byte[] WebP = "RIFF$\u0000\u0000\u0000WEBPVP8 "u8.ToArray();

    private OwnerId? florian;
    private CabinetId? home;

    private OwnerId Florian =>
        florian ?? throw new InvalidOperationException("Florian registers before each test.");

    private CabinetId Home =>
        home ?? throw new InvalidOperationException("Florian's Cabinet exists before each test.");

    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    public static TheoryData<string, byte[]> Accepted =>
        new()
        {
            { "image/jpeg", Jpeg },
            { "image/png", Png },
            { "image/webp", WebP },
        };

    public static TheoryData<string, byte[]> Refused =>
        new()
        {
            { "empty", [] },
            { "GIF", "GIF89a\u0001\u0000\u0001\u0000"u8.ToArray() },
            { "PDF", "%PDF-1.7\n"u8.ToArray() },
            { "text", "Metaxa 12 Stars"u8.ToArray() },
            { "JPEG cut short", [0xFF, 0xD8] },
            { "PNG cut short", [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A] },
            { "RIFF that is no WebP", "RIFF$\u0000\u0000\u0000WAVEfmt "u8.ToArray() },
            { "WebP cut short", "RIFF$\u0000\u0000\u0000WEB"u8.ToArray() },
        };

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

    [Theory]
    [MemberData(nameof(Accepted))]
    public async Task A_stored_photo_is_public_under_its_key_and_cached_for_good(
        string mediaType,
        byte[] photo
    )
    {
        var key = (await Store(photo)).Succeeded();

        using var browser = new HttpClient();
        using var loaded = await browser.GetAsync(
            new Uri(host.PhotoBucketAddress, key.Value),
            Cancellation
        );

        Assert.Equal(HttpStatusCode.OK, loaded.StatusCode);
        Assert.Equal(photo, await loaded.Content.ReadAsByteArrayAsync(Cancellation));
        Assert.Equal(mediaType, loaded.Content.Headers.ContentType?.MediaType);
        Assert.Equal(
            "public, max-age=31536000, immutable",
            string.Join(", ", loaded.Headers.GetValues("Cache-Control"))
        );
    }

    [Fact]
    public async Task Every_stored_photo_gets_a_new_random_key()
    {
        var first = (await Store(Jpeg)).Succeeded();
        var second = (await Store(Jpeg)).Succeeded();

        Assert.NotEqual(first, second);
        Assert.Matches("^[0-9a-f]{32}$", first.Value);
    }

    [Theory]
    [MemberData(nameof(Refused))]
    public async Task Anything_but_a_JPEG_PNG_or_WebP_is_refused(string kind, byte[] upload)
    {
        Assert.NotEmpty(kind);

        var refused = (await Store(upload)).Failed();

        Assert.Equal("photos.unsupported-format", refused.Code);
        Assert.Equal(ErrorKind.Invalid, refused.Kind);
    }

    [Fact]
    public async Task A_photo_up_to_four_megabytes_is_stored_and_a_larger_one_refused()
    {
        var largest = new byte[Photo.MaximumBytes];
        Jpeg.CopyTo(largest, 0);
        var tooLarge = new byte[Photo.MaximumBytes + 1];
        Jpeg.CopyTo(tooLarge, 0);

        (await Store(largest)).Succeeded();
        var refused = (await Store(tooLarge)).Failed();

        Assert.Equal(4 * 1024 * 1024, Photo.MaximumBytes);
        Assert.Equal("photos.too-large", refused.Code);
        Assert.Equal(ErrorKind.Invalid, refused.Kind);
    }

    [Fact]
    public async Task A_Bottle_added_with_a_photo_has_it_as_its_Main_Photo_on_its_page_and_in_the_list()
    {
        var photo = (await Store(Jpeg)).Succeeded();

        var added = (await Add(photo)).Succeeded();

        Assert.Equal(photo, added.MainPhoto);
        Assert.Equal([photo], added.Photos);
        Assert.Equal(photo, (await Find(added.Id)).Succeeded().MainPhoto);
        Assert.Equal(photo, Assert.Single((await InHome()).Succeeded()).MainPhoto);
    }

    [Fact]
    public async Task A_Bottle_added_without_a_photo_has_none()
    {
        var added = (await Add(photo: null)).Succeeded();

        var found = (await Find(added.Id)).Succeeded();
        Assert.Null(found.MainPhoto);
        Assert.Empty(found.Photos);
        Assert.Null(Assert.Single((await InHome()).Succeeded()).MainPhoto);
    }

    [Fact]
    public async Task A_Bottle_refuses_a_photo_key_that_is_not_in_the_photo_store()
    {
        var refused = (await Add(PhotoKey.NewRandom())).Failed();

        Assert.Equal("photos.not-found", refused.Code);
        Assert.Empty((await InHome()).Succeeded());
    }

    [Fact]
    public async Task A_photo_added_beside_the_Main_Photo_follows_it_and_the_Main_Photo_stays()
    {
        var front = (await Store(Jpeg)).Succeeded();
        var bottle = (await Add(front)).Succeeded();
        var back = (await Store(Png)).Succeeded();

        var added = (await AddPhoto(bottle.Id, back)).Succeeded();

        Assert.Equal(front, added.MainPhoto);
        Assert.Equal([front, back], added.Photos);
        Assert.Equal([front, back], (await Find(bottle.Id)).Succeeded().Photos);
        Assert.Equal(front, Assert.Single((await InHome()).Succeeded()).MainPhoto);
    }

    [Fact]
    public async Task The_first_photo_of_a_Bottle_without_one_becomes_its_Main_Photo()
    {
        var bottle = (await Add(photo: null)).Succeeded();
        var photo = await StoredPhoto();

        var added = (await AddPhoto(bottle.Id, photo)).Succeeded();

        Assert.Equal(photo, added.MainPhoto);
        Assert.Equal([photo], added.Photos);
        Assert.Equal(photo, Assert.Single((await InHome()).Succeeded()).MainPhoto);
    }

    [Fact]
    public async Task A_Bottle_has_up_to_three_photos_and_refuses_a_fourth()
    {
        var (bottle, photos) = await ABottleWithThreePhotos();

        var refused = (await AddPhoto(bottle, await StoredPhoto())).Failed();

        Assert.Equal("bottles.too-many-photos", refused.Code);
        Assert.Equal(ErrorKind.Invalid, refused.Kind);
        Assert.Equal(photos.All, (await Find(bottle)).Succeeded().Photos);
    }

    [Fact]
    public async Task A_Bottle_refuses_a_photo_it_already_has()
    {
        var front = await StoredPhoto();
        var bottle = (await Add(front)).Succeeded().Id;
        var back = await StoredPhoto();
        (await AddPhoto(bottle, back)).Succeeded();

        var mainAgain = (await AddPhoto(bottle, front)).Failed();
        var furtherAgain = (await AddPhoto(bottle, back)).Failed();

        Assert.Equal(("photos.key-reused", ErrorKind.Invalid), (mainAgain.Code, mainAgain.Kind));
        Assert.Equal("photos.key-reused", furtherAgain.Code);
        Assert.Equal([front, back], (await Find(bottle)).Succeeded().Photos);
    }

    [Fact]
    public async Task Adding_refuses_a_key_that_is_not_in_the_photo_store_and_keeps_the_photos()
    {
        var photo = await StoredPhoto();
        var bottle = (await Add(photo)).Succeeded().Id;

        var refused = (await AddPhoto(bottle, PhotoKey.NewRandom())).Failed();

        Assert.Equal(("photos.not-found", ErrorKind.NotFound), (refused.Code, refused.Kind));
        Assert.Equal([photo], (await Find(bottle)).Succeeded().Photos);
    }

    [Fact]
    public async Task Starring_a_further_photo_makes_it_the_Main_Photo_and_puts_the_old_one_first_after_it()
    {
        var (bottle, (front, back, detail)) = await ABottleWithThreePhotos();

        var starred = (await MarkAsMainPhoto(bottle, detail)).Succeeded();

        Assert.Equal(detail, starred.MainPhoto);
        Assert.Equal([detail, front, back], starred.Photos);
        Assert.Equal([detail, front, back], (await Find(bottle)).Succeeded().Photos);
        Assert.Equal(detail, Assert.Single((await InHome()).Succeeded()).MainPhoto);
    }

    [Fact]
    public async Task Starring_the_Main_Photo_changes_nothing()
    {
        var (bottle, (front, back, detail)) = await ABottleWithThreePhotos();

        var starred = (await MarkAsMainPhoto(bottle, front)).Succeeded();

        Assert.Equal([front, back, detail], starred.Photos);
    }

    [Fact]
    public async Task Removing_a_further_photo_keeps_the_others_in_their_order()
    {
        var (bottle, (front, back, detail)) = await ABottleWithThreePhotos();

        var removed = (await RemovePhoto(bottle, back)).Succeeded();

        Assert.Equal(front, removed.MainPhoto);
        Assert.Equal([front, detail], removed.Photos);
        Assert.Equal([front, detail], (await Find(bottle)).Succeeded().Photos);
    }

    [Fact]
    public async Task Removing_the_Main_Photo_promotes_the_earliest_added_remaining_photo()
    {
        var (bottle, (front, back, detail)) = await ABottleWithThreePhotos();

        var removed = (await RemovePhoto(bottle, front)).Succeeded();

        Assert.Equal(back, removed.MainPhoto);
        Assert.Equal([back, detail], (await Find(bottle)).Succeeded().Photos);
        Assert.Equal(back, Assert.Single((await InHome()).Succeeded()).MainPhoto);
    }

    [Fact]
    public async Task Removing_the_Main_Photo_after_a_wrong_star_gives_the_star_back()
    {
        var (bottle, (front, back, detail)) = await ABottleWithThreePhotos();
        (await MarkAsMainPhoto(bottle, detail)).Succeeded();

        var removed = (await RemovePhoto(bottle, detail)).Succeeded();

        Assert.Equal([front, back], removed.Photos);
    }

    [Fact]
    public async Task Removing_the_last_photo_leaves_the_Bottle_without_a_photo()
    {
        var photo = await StoredPhoto();
        var bottle = (await Add(photo)).Succeeded().Id;

        var removed = (await RemovePhoto(bottle, photo)).Succeeded();

        Assert.Null(removed.MainPhoto);
        Assert.Empty((await Find(bottle)).Succeeded().Photos);
        Assert.Null(Assert.Single((await InHome()).Succeeded()).MainPhoto);
    }

    [Fact]
    public async Task Removing_or_starring_a_photo_the_Bottle_does_not_have_is_refused()
    {
        var (bottle, photos) = await ABottleWithThreePhotos();
        var elsewhere = await StoredPhoto();

        var removed = (await RemovePhoto(bottle, elsewhere)).Failed();
        var starred = (await MarkAsMainPhoto(bottle, elsewhere)).Failed();

        Assert.Equal(("photos.not-found", ErrorKind.NotFound), (removed.Code, removed.Kind));
        Assert.Equal("photos.not-found", starred.Code);
        Assert.Equal(photos.All, (await Find(bottle)).Succeeded().Photos);
    }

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

    [Fact]
    public async Task A_photo_removed_from_a_Bottle_can_be_added_again()
    {
        var (bottle, (front, back, detail)) = await ABottleWithThreePhotos();
        (await RemovePhoto(bottle, back)).Succeeded();

        var added = (await AddPhoto(bottle, back)).Succeeded();

        Assert.Equal([front, detail, back], added.Photos);
    }

    [Fact]
    public async Task Editing_a_Bottle_keeps_its_photos()
    {
        var (bottle, photos) = await ABottleWithThreePhotos();

        (
            await host.Use<Bottles, Result<BottleDetails>>(bottles =>
                bottles.Edit(
                    bottle,
                    new BottleChanges
                    {
                        Draft = new BottleDraft
                        {
                            Name = "Metaxa 7 Stars",
                            SpiritCategory = SpiritCategory.BrandyAndCognac,
                        },
                        OffMenu = true,
                    },
                    Cancellation
                )
            )
        ).Succeeded();

        var found = (await Find(bottle)).Succeeded();
        Assert.Equal("Metaxa 7 Stars", found.Name);
        Assert.Equal(photos.All, found.Photos);
    }

    [Fact]
    public async Task Nobody_changes_the_photos_of_a_Bottle_in_a_Cabinet_they_are_no_Member_of()
    {
        var (bottle, photos) = await ABottleWithThreePhotos();
        var invitation = (
            await host.Use<Auth, Result<NewInvitation>>(auth => auth.Invite(Florian, Cancellation))
        ).Succeeded();
        var niko = (
            await host.Use<Auth, Result<RegisteredOwner>>(auth =>
                auth.RegisterInvitedOwner(
                    new InvitedOwnerRegistration("niko", Password, invitation.Token.Value),
                    Cancellation
                )
            )
        )
            .Succeeded()
            .Owner.Id;
        var nikos = await StoredPhoto();
        host.SignIn(niko);

        Error[] refused =
        [
            (await AddPhoto(bottle, nikos)).Failed(),
            (await RemovePhoto(bottle, photos.Back)).Failed(),
            (await MarkAsMainPhoto(bottle, photos.Back)).Failed(),
            (await AddPhoto(BottleId.NewRandom(), nikos)).Failed(),
            (await RemovePhoto(BottleId.NewRandom(), photos.Back)).Failed(),
            (await MarkAsMainPhoto(BottleId.NewRandom(), photos.Back)).Failed(),
            (await ReplacePhoto(bottle, photos.Back, nikos)).Failed(),
            (await ReplacePhoto(BottleId.NewRandom(), photos.Back, nikos)).Failed(),
        ];

        Assert.All(refused, error => Assert.Equal("bottles.not-found", error.Code));
        host.SignIn(Florian);
        Assert.Equal(photos.All, (await Find(bottle)).Succeeded().Photos);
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
        host.Use<Bottles, Result<BottleDetails>>(bottles =>
            bottles.Add(
                Home,
                new BottleDraft
                {
                    Name = "Metaxa 12 Stars",
                    SpiritCategory = SpiritCategory.BrandyAndCognac,
                    Photo = photo,
                },
                Cancellation
            )
        );

    private Task<Result<BottleDetails>> AddPhoto(BottleId bottle, PhotoKey photo) =>
        host.Use<Bottles, Result<BottleDetails>>(bottles =>
            bottles.AddPhoto(bottle, photo, Cancellation)
        );

    private Task<Result<BottleDetails>> RemovePhoto(BottleId bottle, PhotoKey photo) =>
        host.Use<Bottles, Result<BottleDetails>>(bottles =>
            bottles.RemovePhoto(bottle, photo, Cancellation)
        );

    private Task<Result<BottleDetails>> MarkAsMainPhoto(BottleId bottle, PhotoKey photo) =>
        host.Use<Bottles, Result<BottleDetails>>(bottles =>
            bottles.MarkAsMainPhoto(bottle, photo, Cancellation)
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
