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
    public async Task A_Bottle_added_with_a_photo_shows_it_on_its_page_and_in_the_list()
    {
        var photo = (await Store(Jpeg)).Succeeded();

        var added = (await Add(photo)).Succeeded();

        Assert.Equal(photo, added.Photo);
        Assert.Equal(photo, (await Find(added.Id)).Succeeded().Photo);
        Assert.Equal(photo, Assert.Single((await InHome()).Succeeded()).Photo);
    }

    [Fact]
    public async Task A_Bottle_added_without_a_photo_has_none()
    {
        var added = (await Add(photo: null)).Succeeded();

        Assert.Null((await Find(added.Id)).Succeeded().Photo);
        Assert.Null(Assert.Single((await InHome()).Succeeded()).Photo);
    }

    [Fact]
    public async Task A_Bottle_refuses_a_photo_key_that_is_not_in_the_photo_store()
    {
        var refused = (await Add(PhotoKey.NewRandom())).Failed();

        Assert.Equal("photos.not-found", refused.Code);
        Assert.Empty((await InHome()).Succeeded());
    }

    [Fact]
    public async Task Replacing_the_photo_puts_the_new_key_on_the_Bottle_and_keeps_the_old_object()
    {
        var first = (await Store(Jpeg)).Succeeded();
        var bottle = (await Add(first)).Succeeded();
        var second = (await Store(Png)).Succeeded();

        var replaced = (await ReplacePhoto(bottle.Id, second)).Succeeded();

        Assert.Equal(second, replaced.Photo);
        Assert.Equal(second, (await Find(bottle.Id)).Succeeded().Photo);
        using var browser = new HttpClient();
        using var old = await browser.GetAsync(
            new Uri(host.PhotoBucketAddress, first.Value),
            Cancellation
        );
        Assert.Equal(HttpStatusCode.OK, old.StatusCode);
    }

    [Fact]
    public async Task Editing_a_Bottle_keeps_its_photo()
    {
        var photo = (await Store(Jpeg)).Succeeded();
        var bottle = (await Add(photo)).Succeeded();

        var edited = (
            await host.Use<Bottles, Result<BottleDetails>>(bottles =>
                bottles.Edit(
                    bottle.Id,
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

        Assert.Equal("Metaxa 7 Stars", edited.Name);
        Assert.Equal(photo, (await Find(bottle.Id)).Succeeded().Photo);
    }

    [Fact]
    public async Task A_Bottle_without_a_photo_gets_one_by_replacing()
    {
        var bottle = (await Add(photo: null)).Succeeded();
        var photo = (await Store(Jpeg)).Succeeded();

        Assert.Equal(photo, (await ReplacePhoto(bottle.Id, photo)).Succeeded().Photo);
    }

    [Fact]
    public async Task Replacing_refuses_a_key_that_is_not_in_the_photo_store_and_keeps_the_photo()
    {
        var photo = (await Store(Jpeg)).Succeeded();
        var bottle = (await Add(photo)).Succeeded();

        var refused = (await ReplacePhoto(bottle.Id, PhotoKey.NewRandom())).Failed();

        Assert.Equal("photos.not-found", refused.Code);
        Assert.Equal(photo, (await Find(bottle.Id)).Succeeded().Photo);
    }

    [Fact]
    public async Task Replacing_refuses_the_key_the_Bottle_already_has()
    {
        var photo = (await Store(Jpeg)).Succeeded();
        var bottle = (await Add(photo)).Succeeded();

        var refused = (await ReplacePhoto(bottle.Id, photo)).Failed();

        Assert.Equal("photos.key-reused", refused.Code);
        Assert.Equal(ErrorKind.Invalid, refused.Kind);
    }

    [Fact]
    public async Task Nobody_replaces_the_photo_of_another_Owners_Bottle()
    {
        var bottle = (await Add(photo: null)).Succeeded();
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
        var photo = (await Store(Jpeg)).Succeeded();
        host.SignIn(niko);

        var refused = (await ReplacePhoto(bottle.Id, photo)).Failed();
        var unknown = (await ReplacePhoto(BottleId.NewRandom(), photo)).Failed();

        Assert.Equal("bottles.not-found", refused.Code);
        Assert.Equal("bottles.not-found", unknown.Code);
        host.SignIn(Florian);
        Assert.Null((await Find(bottle.Id)).Succeeded().Photo);
    }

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

    private Task<Result<BottleDetails>> ReplacePhoto(BottleId bottle, PhotoKey photo) =>
        host.Use<Bottles, Result<BottleDetails>>(bottles =>
            bottles.ReplacePhoto(bottle, photo, Cancellation)
        );

    private Task<Result<BottleDetails>> Find(BottleId bottle) =>
        host.Use<Bottles, Result<BottleDetails>>(bottles => bottles.Find(bottle, Cancellation));

    private Task<Result<BottleSummary[]>> InHome() =>
        host.Use<Bottles, Result<BottleSummary[]>>(bottles =>
            bottles.InCabinet(Home, Cancellation)
        );
}
