namespace AmberRow.Application;

using AmberRow.Domain;

public interface IPhotoStore
{
    Task Put(PhotoKey key, Photo photo, CancellationToken cancellationToken);

    Task<bool> Exists(PhotoKey key, CancellationToken cancellationToken);

    Task<Photo?> Read(PhotoKey key, CancellationToken cancellationToken);

    Task<IReadOnlyList<PhotoObject>> List(CancellationToken cancellationToken);

    Task Delete(PhotoKey key, CancellationToken cancellationToken);
}
