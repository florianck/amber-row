namespace AmberRow.Infrastructure.Photos;

using Amazon.S3;
using Amazon.S3.Model;
using AmberRow.Application;
using AmberRow.Domain;

internal sealed class S3PhotoStore(IAmazonS3 s3, string bucket) : IPhotoStore
{
    // A key is never reused, so browsers and the PWA may keep a photo for good (ADR-0013).
    private const string CachedForGood = "public, max-age=31536000, immutable";

    public async Task Put(PhotoKey key, Photo photo, CancellationToken cancellationToken)
    {
        using var bytes = new MemoryStream(photo.Bytes.ToArray(), writable: false);
        var request = new PutObjectRequest
        {
            BucketName = bucket,
            Key = key.Value,
            InputStream = bytes,
            ContentType = photo.MediaType,
        };
        request.Headers.CacheControl = CachedForGood;
        await s3.PutObjectAsync(request, cancellationToken);
    }
}
