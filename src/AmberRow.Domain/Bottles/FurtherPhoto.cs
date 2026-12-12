namespace AmberRow.Domain.Bottles;

public sealed class FurtherPhoto
{
    private FurtherPhoto(PhotoKey key, int position)
    {
        Key = key;
        Position = position;
    }

    public PhotoKey Key { get; private set; }

    public int Position { get; private set; }

    internal static FurtherPhoto After(IReadOnlyCollection<FurtherPhoto> earlier, PhotoKey key) =>
        new(key, earlier.Select(photo => photo.Position + 1).DefaultIfEmpty(0).Max());

    internal static FurtherPhoto Before(IReadOnlyCollection<FurtherPhoto> later, PhotoKey key) =>
        new(key, later.Select(photo => photo.Position - 1).DefaultIfEmpty(0).Min());

    internal FurtherPhoto ReplacedBy(PhotoKey key) => new(key, Position);
}
