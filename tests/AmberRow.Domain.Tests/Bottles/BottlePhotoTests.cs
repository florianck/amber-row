namespace AmberRow.Domain.Tests.Bottles;

using AmberRow.Domain;
using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;
using AmberRow.Domain.Tests.Testing;

public sealed class BottlePhotoTests
{
    private static readonly PhotoKey Front = PhotoKey.NewRandom();
    private static readonly PhotoKey Back = PhotoKey.NewRandom();
    private static readonly PhotoKey Detail = PhotoKey.NewRandom();
    private static readonly PhotoKey Fourth = PhotoKey.NewRandom();

    [Fact]
    public void A_Bottle_added_without_a_photo_has_none()
    {
        var bottle = WithPhotos();

        Assert.Null(bottle.MainPhoto);
        Assert.Empty(bottle.Photos);
    }

    [Fact]
    public void A_Bottle_added_without_a_star_has_the_first_photo_as_its_Main_Photo() =>
        AssertPhotos([Front, Back, Detail], WithPhotos(Front, Back, Detail));

    [Fact]
    public void A_Bottle_added_with_a_star_has_the_starred_photo_first_and_the_others_after_it() =>
        AssertPhotos(
            [Back, Front, Detail],
            Add([Front, Back, Detail], mainPhoto: Back).Succeeded()
        );

    [Fact]
    public void A_Bottle_is_not_added_with_photos_that_break_a_rule()
    {
        Assert.Equal(BottlesErrors.TooManyPhotos, Add([Front, Back, Detail, Fourth]).Failed());
        Assert.Equal(PhotoErrors.KeyReused, Add([Front, Back, Front]).Failed());
        Assert.Equal(PhotoErrors.NotFound, Add([Front, PhotoKey.NewRandom()]).Failed());
        Assert.Equal(PhotoErrors.NotFound, Add([Front, Back], mainPhoto: Detail).Failed());
    }

    [Fact]
    public void The_first_photo_becomes_the_Main_Photo_and_later_ones_follow_it()
    {
        var bottle = WithPhotos();

        bottle.AddPhoto(Front, isStored: true).Succeeded();
        AssertPhotos([Front], bottle);

        bottle.AddPhoto(Back, isStored: true).Succeeded();
        bottle.AddPhoto(Detail, isStored: true).Succeeded();
        AssertPhotos([Front, Back, Detail], bottle);
    }

    [Fact]
    public void A_fourth_photo_is_refused()
    {
        var bottle = WithPhotos(Front, Back, Detail);

        Assert.Equal(BottlesErrors.TooManyPhotos, bottle.AddPhoto(Fourth, isStored: true).Failed());
        AssertPhotos([Front, Back, Detail], bottle);
    }

    [Fact]
    public void A_photo_the_Bottle_already_has_is_refused()
    {
        var bottle = WithPhotos(Front, Back);

        Assert.Equal(PhotoErrors.KeyReused, bottle.AddPhoto(Front, isStored: true).Failed());
        Assert.Equal(PhotoErrors.KeyReused, bottle.AddPhoto(Back, isStored: true).Failed());
        AssertPhotos([Front, Back], bottle);
    }

    [Fact]
    public void A_photo_that_is_not_stored_is_refused()
    {
        var bottle = WithPhotos(Front);

        Assert.Equal(PhotoErrors.NotFound, bottle.AddPhoto(Back, isStored: false).Failed());
        AssertPhotos([Front], bottle);
    }

    [Fact]
    public void Starring_a_further_photo_puts_the_old_Main_Photo_first_after_it()
    {
        var bottle = WithPhotos(Front, Back, Detail);

        bottle.MarkAsMainPhoto(Detail).Succeeded();
        AssertPhotos([Detail, Front, Back], bottle);

        bottle.MarkAsMainPhoto(Back).Succeeded();
        AssertPhotos([Back, Detail, Front], bottle);
    }

    [Fact]
    public void Starring_the_Main_Photo_changes_nothing()
    {
        var bottle = WithPhotos(Front, Back, Detail);

        bottle.MarkAsMainPhoto(Front).Succeeded();

        AssertPhotos([Front, Back, Detail], bottle);
    }

    [Fact]
    public void Removing_a_further_photo_keeps_the_others_in_their_order()
    {
        var bottle = WithPhotos(Front, Back, Detail);

        bottle.RemovePhoto(Back).Succeeded();

        AssertPhotos([Front, Detail], bottle);
    }

    [Fact]
    public void Removing_the_Main_Photo_promotes_the_earliest_added_remaining_photo()
    {
        var bottle = WithPhotos(Front, Back, Detail);

        bottle.RemovePhoto(Front).Succeeded();

        AssertPhotos([Back, Detail], bottle);
    }

    [Fact]
    public void Removing_the_Main_Photo_after_a_wrong_star_gives_the_star_back()
    {
        var bottle = WithPhotos(Front, Back, Detail);
        bottle.MarkAsMainPhoto(Detail).Succeeded();

        bottle.RemovePhoto(Detail).Succeeded();

        AssertPhotos([Front, Back], bottle);
    }

    [Fact]
    public void Removing_the_last_photo_leaves_the_Bottle_without_a_photo()
    {
        var bottle = WithPhotos(Front);

        bottle.RemovePhoto(Front).Succeeded();

        Assert.Null(bottle.MainPhoto);
        Assert.Empty(bottle.Photos);
    }

    [Fact]
    public void A_removed_photo_can_be_added_again_and_comes_last()
    {
        var bottle = WithPhotos(Front, Back, Detail);
        bottle.RemovePhoto(Back).Succeeded();

        bottle.AddPhoto(Back, isStored: true).Succeeded();

        AssertPhotos([Front, Detail, Back], bottle);
    }

    [Fact]
    public void Removing_starring_or_replacing_a_photo_the_Bottle_does_not_have_is_refused()
    {
        var bottle = WithPhotos(Front, Back);

        Assert.Equal(PhotoErrors.NotFound, bottle.RemovePhoto(Detail).Failed());
        Assert.Equal(PhotoErrors.NotFound, bottle.MarkAsMainPhoto(Detail).Failed());
        Assert.Equal(
            PhotoErrors.NotFound,
            bottle.ReplacePhoto(Detail, Fourth, replacementIsStored: true).Failed()
        );
        AssertPhotos([Front, Back], bottle);
        Assert.Equal(PhotoErrors.NotFound, WithPhotos().MarkAsMainPhoto(Front).Failed());
    }

    [Fact]
    public void A_replaced_photo_keeps_its_place()
    {
        var bottle = WithPhotos(Front, Back, Detail);

        bottle.ReplacePhoto(Back, Fourth, replacementIsStored: true).Succeeded();
        AssertPhotos([Front, Fourth, Detail], bottle);

        bottle.ReplacePhoto(Front, Back, replacementIsStored: true).Succeeded();
        AssertPhotos([Back, Fourth, Detail], bottle);
    }

    [Fact]
    public void A_replacement_the_Bottle_already_has_is_refused()
    {
        var bottle = WithPhotos(Front, Back, Detail);

        Assert.Equal(
            PhotoErrors.KeyReused,
            bottle.ReplacePhoto(Front, Detail, replacementIsStored: true).Failed()
        );
        Assert.Equal(
            PhotoErrors.KeyReused,
            bottle.ReplacePhoto(Back, Back, replacementIsStored: true).Failed()
        );
        AssertPhotos([Front, Back, Detail], bottle);
    }

    [Fact]
    public void A_replacement_that_is_not_stored_is_refused()
    {
        var bottle = WithPhotos(Front, Back);

        Assert.Equal(
            PhotoErrors.NotFound,
            bottle.ReplacePhoto(Back, Detail, replacementIsStored: false).Failed()
        );
        AssertPhotos([Front, Back], bottle);
    }

    private static void AssertPhotos(PhotoKey[] expected, Bottle bottle)
    {
        Assert.Equal(expected, bottle.Photos);
        Assert.Equal(expected[0], bottle.MainPhoto);
    }

    private static Bottle WithPhotos(params PhotoKey[] photos) => Add(photos).Succeeded();

    private static Result<Bottle> Add(PhotoKey[] photos, PhotoKey? mainPhoto = null) =>
        Bottle.Add(
            CabinetId.NewRandom(),
            addedByAMember: true,
            new BottleDraft
            {
                Name = "Metaxa 12 Stars",
                SpiritCategory = SpiritCategory.BrandyAndCognac,
                Photos = photos,
                MainPhoto = mainPhoto,
            },
            storedPhotos: [Front, Back, Detail, Fourth]
        );
}
