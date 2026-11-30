namespace AmberRow.Application;

using AmberRow.Domain;

public interface IPhotoStore
{
    Task Put(PhotoKey key, Photo photo, CancellationToken cancellationToken);

    Task<Photo?> Read(PhotoKey key, CancellationToken cancellationToken);
}
