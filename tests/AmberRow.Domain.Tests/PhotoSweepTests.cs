namespace AmberRow.Domain.Tests;

using AmberRow.Domain;

public sealed class PhotoSweepTests
{
    private static readonly DateTimeOffset Now = new(2026, 11, 30, 3, 0, 0, TimeSpan.Zero);

    [Fact]
    public void An_unreferenced_photo_exactly_a_day_old_is_kept_and_a_tick_older_one_is_swept()
    {
        var exactlyADay = new PhotoObject(PhotoKey.NewRandom(), Now - TimeSpan.FromDays(1));
        var aTickOlder = new PhotoObject(
            PhotoKey.NewRandom(),
            Now - TimeSpan.FromDays(1) - TimeSpan.FromTicks(1)
        );

        var sweep = PhotoSweep.Of([exactlyADay, aTickOlder], new HashSet<PhotoKey>(), Now);

        Assert.Equal([aTickOlder.Key], sweep.Unreferenced);
        Assert.Equal(1, sweep.Kept);
    }
}
