namespace AmberRow.Infrastructure.Photos;

using System.Net;
using Amazon.Runtime;
using Amazon.S3;
using Amazon.S3.Model;
using AmberRow.Application;
using AmberRow.Domain;

internal sealed class S3PhotoStore(PhotoStoreOptions options) : IPhotoStore, IDisposable
{
    // A key is never reused, so browsers and the PWA may keep a photo for good (ADR-0013).
    private const string CachedForGood = "public, max-age=31536000, immutable";

    private readonly Lazy<AmazonS3Client> client = new(() => Connect(options));

    public async Task Put(PhotoKey key, Photo photo, CancellationToken cancellationToken)
    {
        using var bytes = new MemoryStream(photo.Bytes.ToArray(), writable: false);
        var request = new PutObjectRequest
        {
            BucketName = Bucket(),
            Key = key.Value,
            InputStream = bytes,
            ContentType = photo.MediaType,
        };
        request.Headers.CacheControl = CachedForGood;
        await client.Value.PutObjectAsync(request, cancellationToken);
    }

    public async Task<bool> Exists(PhotoKey key, CancellationToken cancellationToken)
    {
        try
        {
            await client.Value.GetObjectMetadataAsync(Bucket(), key.Value, cancellationToken);
            return true;
        }
        catch (AmazonS3Exception missing) when (missing.StatusCode == HttpStatusCode.NotFound)
        {
            return false;
        }
    }

    public async Task<Photo?> Read(PhotoKey key, CancellationToken cancellationToken)
    {
        try
        {
            using var stored = await client.Value.GetObjectAsync(
                Bucket(),
                key.Value,
                cancellationToken
            );
            using var bytes = new MemoryStream();
            await stored.ResponseStream.CopyToAsync(bytes, cancellationToken);
            return Photo
                .Of(bytes.ToArray())
                .Match(
                    photo => photo,
                    refused =>
                        throw new InvalidOperationException(
                            $"The stored photo {key} breaks the rule {refused.Code}."
                        )
                );
        }
        catch (AmazonS3Exception missing) when (missing.StatusCode == HttpStatusCode.NotFound)
        {
            return null;
        }
    }

    public async Task<IReadOnlyList<PhotoObject>> List(CancellationToken cancellationToken)
    {
        var listed = new List<PhotoObject>();
        var pages = client.Value.Paginators.ListObjectsV2(
            new ListObjectsV2Request { BucketName = Bucket() }
        );
        await foreach (var stored in pages.S3Objects.WithCancellation(cancellationToken))
        {
            if (
                !PhotoKey.Parse(stored.Key).IsFailure(out _, out var key)
                && stored.LastModified is { } lastModified
            )
            {
                listed.Add(
                    new PhotoObject(key, new DateTimeOffset(lastModified.ToUniversalTime()))
                );
            }
        }

        return listed;
    }

    public Task Delete(PhotoKey key, CancellationToken cancellationToken) =>
        client.Value.DeleteObjectAsync(Bucket(), key.Value, cancellationToken);

    public void Dispose()
    {
        if (client.IsValueCreated)
        {
            client.Value.Dispose();
        }
    }

    private string Bucket() => options.Bucket ?? throw Missing(nameof(PhotoStoreOptions.Bucket));

    // Neon Object Storage and RustFS serve buckets under the path, not as subdomains, and do not take the SDK's default trailing checksums.
    private static AmazonS3Client Connect(PhotoStoreOptions options) =>
        new(
            new BasicAWSCredentials(
                options.AccessKey ?? throw Missing(nameof(PhotoStoreOptions.AccessKey)),
                options.SecretKey ?? throw Missing(nameof(PhotoStoreOptions.SecretKey))
            ),
            new AmazonS3Config
            {
                ServiceURL = (
                    options.ServiceUrl ?? throw Missing(nameof(PhotoStoreOptions.ServiceUrl))
                ).ToString(),
                ForcePathStyle = true,
                RequestChecksumCalculation = RequestChecksumCalculation.WHEN_REQUIRED,
                ResponseChecksumValidation = ResponseChecksumValidation.WHEN_REQUIRED,
            }
        );

    private static InvalidOperationException Missing(string setting) =>
        new($"The setting '{PhotoStoreOptions.Section}:{setting}' is not configured.");
}
