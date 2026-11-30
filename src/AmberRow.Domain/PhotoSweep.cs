namespace AmberRow.Domain;

public sealed record PhotoSweep(IReadOnlyList<PhotoKey> Unreferenced, int Kept)
{
    public static readonly TimeSpan GracePeriod = TimeSpan.FromDays(1);

    public static PhotoSweep Of(
        IReadOnlyCollection<PhotoObject> stored,
        IReadOnlySet<PhotoKey> referenced,
        DateTimeOffset now
    )
    {
        PhotoKey[] unreferenced =
        [
            .. stored
                .Where(photo => photo.StoredAt < now - GracePeriod)
                .Select(photo => photo.Key)
                .Where(key => !referenced.Contains(key)),
        ];
        return new(unreferenced, stored.Count - unreferenced.Length);
    }
}
