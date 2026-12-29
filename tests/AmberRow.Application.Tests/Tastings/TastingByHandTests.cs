namespace AmberRow.Application.Tests.Tastings;

using System.Text.Json;
using AmberRow.Application.Tests.Testing;
using AmberRow.Domain;
using AmberRow.Domain.Auth;
using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;
using AmberRow.Domain.Tastings;

public sealed class TastingByHandTests(AmberRowTestHost host) : IAsyncLifetime
{
    private readonly Club club = new(host);
    private readonly TastingClub tastingClub = new(host);
    private OwnerId florian;
    private OwnerId niko;
    private CabinetId home;

    public async ValueTask InitializeAsync()
    {
        await host.ResetDatabase();
        florian = await club.RegisterFirstOwner("florian");
        niko = await club.RegisterInvited(florian, "niko");
        home = await club.CreateCabinet(florian, "Zuhause");
    }

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task A_Tasting_is_read_back_in_order_with_texts_copied_from_its_Bottles()
    {
        var strong = await tastingClub.Add(home, TastingClub.Whisky("Aberlour", 59m));
        var mild = await tastingClub.Add(
            home,
            TastingClub.Whisky("Glenkinchie", 40m) with
            {
                Producer = "Diageo",
                Style = "Single Malt",
                Country = "GB",
                Region = "Lowlands",
                AgeInYears = 12,
                Texts = [new("de", "Leicht und blumig.", "Zitrone", "Honig", "kurz")],
            }
        );

        var lined = (await tastingClub.LineUp(home, strong, mild)).Succeeded();
        await tastingClub.Edit(
            mild,
            new BottleChanges { Draft = TastingClub.Whisky("Umbenannt", 40m) }
        );
        var found = (await tastingClub.Find(lined.Id)).Succeeded();

        Assert.Equal((home, "Samstagabend", 4), (found.Cabinet, found.Title, found.Tasters));
        Assert.Null(found.Thread);
        Assert.Equal(host.Clock.GetUtcNow(), found.CreatedAt, TimeSpan.FromMilliseconds(1));
        Assert.Equal(
            ["Glenkinchie", "Aberlour"],
            found.Drams.Select(dram => dram.Name),
            StringComparer.Ordinal
        );
        Assert.Equal(lined.Drams, found.Drams);
        var first = found.Drams[0];
        Assert.Equal(
            ("Diageo", "Single Malt", "GB", "Lowlands", 12, 40m),
            (
                first.Producer,
                first.Style,
                first.Country,
                first.Region,
                first.AgeInYears,
                first.AlcoholByVolume
            )
        );
        Assert.Equal(
            ("Leicht und blumig.", "Zitrone", "Honig", "kurz"),
            (first.Story, first.Nose, first.Palate, first.Finish)
        );
        Assert.Equal((null, null), (first.Smoke, first.Richness));
        Assert.Equal((mild, true), (first.Bottle, first.Available));
    }

    [Fact]
    public async Task Every_Member_sees_and_deletes_a_Tasting_and_nobody_else()
    {
        var first = await tastingClub.Add(home, TastingClub.Whisky("Ardbeg"));
        var second = await tastingClub.Add(home, TastingClub.Whisky("Balvenie"));
        var tasting = (await tastingClub.LineUp(home, first, second)).Succeeded().Id;

        host.SignIn(niko);
        Assert.Equal(TastingsErrors.NotFound, (await tastingClub.Find(tasting)).Failed());
        Assert.Equal(TastingsErrors.NotFound, (await tastingClub.Delete(tasting)).Failed());
        Assert.Equal(
            TastingsErrors.NotFound,
            (await tastingClub.LineUp(home, first, second)).Failed()
        );

        await club.Join(florian, home, niko);
        host.SignIn(niko);
        Assert.Equal(tasting, (await tastingClub.Find(tasting)).Succeeded().Id);
        (await tastingClub.Delete(tasting)).Succeeded();

        host.SignIn(florian);
        Assert.Equal(TastingsErrors.NotFound, (await tastingClub.Find(tasting)).Failed());
        var stored = await tastingClub.Stored("tastings", "drams");
        Assert.DoesNotContain("Ardbeg", stored, StringComparison.Ordinal);
        Assert.DoesNotContain("Samstagabend", stored, StringComparison.Ordinal);
    }

    [Fact]
    public async Task Only_distinct_unfinished_Whisky_of_this_Cabinet_can_be_lined_up()
    {
        var whisky = await tastingClub.Add(home, TastingClub.Whisky("Ardbeg"));
        var rum = await tastingClub.Add(
            home,
            TastingClub.Whisky("Zacapa") with
            {
                SpiritCategory = SpiritCategory.Rum,
            }
        );
        var finished = await tastingClub.Add(home, TastingClub.Whisky("Balvenie"));
        await tastingClub.Edit(finished, new BottleChanges { Finished = true });
        var office = await club.CreateCabinet(florian, "Büro");
        var foreign = await tastingClub.Add(office, TastingClub.Whisky("Lagavulin"));

        foreach (var unsuitable in new[] { rum, finished, foreign, BottleId.NewRandom() })
        {
            Assert.Equal(
                TastingsErrors.BottleNotSuitable,
                (await tastingClub.LineUp(home, whisky, unsuitable)).Failed()
            );
        }

        Assert.Equal(
            TastingsErrors.BottleRepeated,
            (await tastingClub.LineUp(home, whisky, whisky)).Failed()
        );
        Assert.DoesNotContain(
            "Ardbeg",
            await tastingClub.Stored("tastings", "drams"),
            StringComparison.Ordinal
        );
    }

    [Fact]
    public async Task A_Dram_stays_when_its_Bottle_is_deleted_moved_or_Finished()
    {
        var office = await club.CreateCabinet(florian, "Büro");
        var deleted = await tastingClub.Add(home, TastingClub.Whisky("Ardbeg", 40m));
        var moved = await tastingClub.Add(home, TastingClub.Whisky("Balvenie", 43m));
        var finished = await tastingClub.Add(home, TastingClub.Whisky("Caol Ila", 46m));
        await tastingClub.GivePhoto(deleted);
        await tastingClub.GivePhoto(moved);
        var kept = await tastingClub.GivePhoto(finished);
        var lined = (await tastingClub.LineUp(home, deleted, moved, finished)).Succeeded();
        Assert.All(lined.Drams, dram => Assert.NotNull(dram.MainPhoto));

        await tastingClub.DeleteBottle(deleted);
        await tastingClub.Edit(moved, new BottleChanges { Cabinet = office });
        await tastingClub.Edit(finished, new BottleChanges { Finished = true });

        var drams = (await tastingClub.Find(lined.Id)).Succeeded().Drams;
        Assert.Equal(
            ["Ardbeg", "Balvenie", "Caol Ila"],
            drams.Select(dram => dram.Name),
            StringComparer.Ordinal
        );
        Assert.Equal(lined.Drams.Select(dram => dram.Id), drams.Select(dram => dram.Id));
        Assert.All(drams, dram => Assert.False(dram.Available));
        Assert.Equal([null, null, finished], drams.Select(dram => dram.Bottle));
        Assert.Equal([null, null, kept], drams.Select(dram => dram.MainPhoto));
        Assert.DoesNotContain(
            deleted.Value.ToString(),
            await tastingClub.Stored("drams"),
            StringComparison.Ordinal
        );
    }

    [Fact]
    public async Task A_Tasting_never_holds_or_shows_the_private_note_of_a_Bottle()
    {
        const string note = "Geschenk von Niko";
        var noted = await tastingClub.Add(
            home,
            TastingClub.Whisky("Ardbeg") with
            {
                PrivateNote = note,
            }
        );
        var other = await tastingClub.Add(home, TastingClub.Whisky("Balvenie"));

        var lined = (await tastingClub.LineUp(home, noted, other)).Succeeded();
        var found = (await tastingClub.Find(lined.Id)).Succeeded();

        Assert.DoesNotContain(note, JsonSerializer.Serialize(found), StringComparison.Ordinal);
        Assert.DoesNotContain(
            note,
            await tastingClub.Stored("tastings", "drams"),
            StringComparison.Ordinal
        );
    }

    [Fact]
    public async Task A_deleted_Cabinet_takes_its_Tastings_and_no_other_Cabinets()
    {
        var office = await club.CreateCabinet(florian, "Büro");
        var atHome = await LineUpTwo(home, "Ardbeg", "Balvenie");
        var atWork = await LineUpTwo(office, "Lagavulin", "Macallan");

        (await club.DeleteCabinet(florian, home)).Succeeded();

        Assert.Equal(TastingsErrors.NotFound, (await tastingClub.Find(atHome)).Failed());
        Assert.Equal(2, (await tastingClub.Find(atWork)).Succeeded().Drams.Count);
        var stored = await tastingClub.Stored("tastings", "drams");
        Assert.DoesNotContain("Ardbeg", stored, StringComparison.Ordinal);
        Assert.DoesNotContain(atHome.Value.ToString(), stored, StringComparison.Ordinal);
    }

    [Fact]
    public async Task A_deleted_account_takes_the_Tastings_of_its_own_Cabinets_only()
    {
        await club.Join(florian, home, niko);
        var shared = await LineUpTwo(home, "Ardbeg", "Balvenie");
        var own = await club.CreateCabinet(niko, "Nikos");
        var ofNiko = await LineUpTwo(own, "Lagavulin", "Macallan");

        (await club.DeleteAccount(niko, "niko")).Succeeded();

        host.SignIn(florian);
        Assert.Equal(2, (await tastingClub.Find(shared)).Succeeded().Drams.Count);
        var stored = await tastingClub.Stored("tastings", "drams");
        Assert.DoesNotContain("Lagavulin", stored, StringComparison.Ordinal);
        Assert.DoesNotContain(ofNiko.Value.ToString(), stored, StringComparison.Ordinal);
    }

    private async Task<TastingId> LineUpTwo(CabinetId cabinet, string first, string second) =>
        (
            await tastingClub.LineUp(
                cabinet,
                await tastingClub.Add(cabinet, TastingClub.Whisky(first)),
                await tastingClub.Add(cabinet, TastingClub.Whisky(second))
            )
        )
            .Succeeded()
            .Id;
}
