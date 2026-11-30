[assembly: AssemblyFixture(typeof(AmberRow.Api.Tests.Testing.PhotoStoreServer))]

namespace AmberRow.Api.Tests.Testing;

using Amazon.S3;
using Amazon.S3.Model;
using DotNet.Testcontainers.Builders;
using DotNet.Testcontainers.Containers;

public sealed class PhotoStoreServer : IAsyncLifetime
{
    public const string Bucket = "photos";
    private const string AccessKey = "amberrow";
    private const string SecretKey = "amberrow-secret";
    private const int Port = 9000;

    private readonly IContainer container = new ContainerBuilder("ghcr.io/rustfs/rustfs:1.0.7")
        .WithEnvironment("RUSTFS_ACCESS_KEY", AccessKey)
        .WithEnvironment("RUSTFS_SECRET_KEY", SecretKey)
        .WithPortBinding(Port, assignRandomHostPort: true)
        .WithWaitStrategy(
            Wait.ForUnixContainer()
                .UntilHttpRequestIsSucceeded(request => request.ForPort(Port).ForPath("/health"))
        )
        .Build();

    public Uri Endpoint =>
        new UriBuilder("http", container.Hostname, container.GetMappedPublicPort(Port)).Uri;

    public Uri PublicBaseUrl => new(Endpoint, Bucket);

    public IEnumerable<KeyValuePair<string, string>> Settings =>
        new Dictionary<string, string>(StringComparer.Ordinal)
        {
            ["PhotoStore:ServiceUrl"] = Endpoint.ToString(),
            ["PhotoStore:Bucket"] = Bucket,
            ["PhotoStore:AccessKey"] = AccessKey,
            ["PhotoStore:SecretKey"] = SecretKey,
            ["PhotoStore:PublicBaseUrl"] = PublicBaseUrl.ToString(),
        };

    public IEnumerable<KeyValuePair<string, string>> EnvironmentFor(string bucket) =>
        new Dictionary<string, string>(StringComparer.Ordinal)
        {
            ["PhotoStore__ServiceUrl"] = Endpoint.ToString(),
            ["PhotoStore__Bucket"] = bucket,
            ["PhotoStore__AccessKey"] = AccessKey,
            ["PhotoStore__SecretKey"] = SecretKey,
        };

    public async Task<string> CreateEmptyBucket()
    {
        var bucket = $"photos-{Guid.NewGuid():N}";
        using var s3 = Connect();
        await s3.PutBucketAsync(new PutBucketRequest { BucketName = bucket });
        return bucket;
    }

    public async Task Put(string bucket, string key)
    {
        using var s3 = Connect();
        await s3.PutObjectAsync(
            new PutObjectRequest
            {
                BucketName = bucket,
                Key = key,
                ContentBody = "photo",
            }
        );
    }

    public async Task<bool> Holds(string bucket, string key)
    {
        using var s3 = Connect();
        var listed = await s3.ListObjectsV2Async(
            new ListObjectsV2Request { BucketName = bucket, Prefix = key }
        );
        return listed.S3Objects?.Any(stored => stored.Key == key) == true;
    }

    public async ValueTask InitializeAsync()
    {
        await container.StartAsync();
        using var s3 = Connect();
        await s3.PutBucketAsync(new PutBucketRequest { BucketName = Bucket });
        await s3.PutBucketPolicyAsync(
            new PutBucketPolicyRequest
            {
                BucketName = Bucket,
                Policy = $$"""
                {"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"AWS":["*"]},"Action":["s3:GetObject"],"Resource":["arn:aws:s3:::{{Bucket}}/*"]}]}
                """,
            }
        );
    }

    public ValueTask DisposeAsync() => container.DisposeAsync();

    private AmazonS3Client Connect() =>
        new(
            AccessKey,
            SecretKey,
            new AmazonS3Config { ServiceURL = Endpoint.ToString(), ForcePathStyle = true }
        );
}
