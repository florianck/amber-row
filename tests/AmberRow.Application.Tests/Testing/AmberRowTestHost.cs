[assembly: AssemblyFixture(typeof(AmberRow.Application.Tests.Testing.AmberRowTestHost))]

// Test classes share one database that each class resets, so they must not run concurrently.
[assembly: Xunit.v3.Parallelization(Mode = Xunit.Sdk.ParallelMode.None)]

namespace AmberRow.Application.Tests.Testing;

using Amazon.S3;
using Amazon.S3.Model;
using AmberRow.Application;
using AmberRow.Application.ErrorReporting;
using AmberRow.Domain.Auth;
using AmberRow.Domain.Auth.Events;
using AmberRow.Domain.Cabinets.Events;
using AmberRow.Infrastructure;
using DotNet.Testcontainers.Builders;
using DotNet.Testcontainers.Configurations;
using DotNet.Testcontainers.Containers;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using Respawn;
using Testcontainers.PostgreSql;

public sealed class AmberRowTestHost : IAsyncLifetime
{
    public const string BuildVersion = "1.2.3-test";
    public const string BootstrapCode = "test-bootstrap-code";

    public static readonly ErrorReportingSettings ErrorReporting = new(
        Dsn: null,
        "test",
        BuildVersion
    );

    public const string PhotoStoreAccessKey = "amberrow";
    public const string PhotoStoreSecretKey = "amberrow-secret";
    public const string PhotoBucket = "photos";
    private const int PhotoStorePort = 9000;

    private readonly PostgreSqlContainer database;
    private readonly IContainer photoStore;
    private ServiceProvider? services;
    private Respawner? respawner;

    public AmberRowTestHost()
    {
        // Docker Hub rate-limits anonymous pulls; mirror.gcr.io serves the same images.
        TestcontainersSettings.HubImageNamePrefix = "mirror.gcr.io";

        database = new PostgreSqlBuilder("postgres:18.7-alpine").Build();
        photoStore = new ContainerBuilder("ghcr.io/rustfs/rustfs:1.0.7")
            .WithEnvironment("RUSTFS_ACCESS_KEY", PhotoStoreAccessKey)
            .WithEnvironment("RUSTFS_SECRET_KEY", PhotoStoreSecretKey)
            .WithPortBinding(PhotoStorePort, assignRandomHostPort: true)
            .WithWaitStrategy(
                Wait.ForUnixContainer()
                    .UntilHttpRequestIsSucceeded(request =>
                        request.ForPort(PhotoStorePort).ForPath("/health")
                    )
            )
            .Build();
    }

    public IServiceProvider Services => services ?? throw NotInitialized();

    public FakeClock Clock { get; } = new();

    public RecordedDomainEvents DomainEvents { get; } = new();

    public SignedInOwner CurrentOwner { get; } = new();

    public string ConnectionString => database.GetConnectionString();

    public Uri PhotoStoreEndpoint =>
        new UriBuilder(
            "http",
            photoStore.Hostname,
            photoStore.GetMappedPublicPort(PhotoStorePort)
        ).Uri;

    public Uri PhotoBucketAddress => new(PhotoStoreEndpoint, $"{PhotoBucket}/");

    public async ValueTask InitializeAsync()
    {
        await Task.WhenAll(database.StartAsync(), photoStore.StartAsync());
        await CreatePublicPhotoBucket();

        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(
                new Dictionary<string, string?>(StringComparer.Ordinal)
                {
                    ["ConnectionStrings:AmberRow"] = database.GetConnectionString(),
                    ["PhotoStore:ServiceUrl"] = PhotoStoreEndpoint.ToString(),
                    ["PhotoStore:Bucket"] = PhotoBucket,
                    ["PhotoStore:AccessKey"] = PhotoStoreAccessKey,
                    ["PhotoStore:SecretKey"] = PhotoStoreSecretKey,
                }
            )
            .Build();
        services = new ServiceCollection()
            .AddLogging()
            .AddSingleton(new BuildVersion(BuildVersion))
            .AddSingleton(new BootstrapCode(BootstrapCode))
            .AddSingleton(ErrorReporting)
            .AddSingleton<TimeProvider>(Clock)
            .AddSingleton(DomainEvents)
            .AddSingleton<ICurrentOwner>(CurrentOwner)
            .AddApplication()
            .AddInfrastructure(configuration)
            // After the features' handlers, so a failing recorder fails a reaction that has already run.
            .AddScoped<IInTransactionHandler<OwnerDeleted>, RecordingHandler<OwnerDeleted>>()
            .AddScoped<IInTransactionHandler<CabinetDeleted>, RecordingHandler<CabinetDeleted>>()
            .BuildServiceProvider(
                new ServiceProviderOptions { ValidateOnBuild = true, ValidateScopes = true }
            );

        await Services.MigrateDatabase(TestContext.Current.CancellationToken);

        await using var connection = new NpgsqlConnection(database.GetConnectionString());
        await connection.OpenAsync();
        respawner = await Respawner.CreateAsync(
            connection,
            new RespawnerOptions
            {
                DbAdapter = DbAdapter.Postgres,
                SchemasToInclude = ["public"],
                TablesToIgnore = ["__EFMigrationsHistory"],
            }
        );
    }

    public async Task<T> Use<TFeature, T>(Func<TFeature, Task<T>> use)
        where TFeature : notnull
    {
        await using var scope = Services.CreateAsyncScope();
        return await use(scope.ServiceProvider.GetRequiredService<TFeature>());
    }

    public async Task ResetDatabase()
    {
        await using var connection = new NpgsqlConnection(database.GetConnectionString());
        await connection.OpenAsync();
        await (respawner ?? throw NotInitialized()).ResetAsync(connection);
        Clock.Reset();
        DomainEvents.Reset();
        SignOut();
    }

    public async Task EmptyPhotoBucket()
    {
        using var s3 = ConnectToThePhotoStore();
        var pages = s3.Paginators.ListObjectsV2(
            new ListObjectsV2Request { BucketName = PhotoBucket }
        );
        await foreach (var stored in pages.S3Objects)
        {
            await s3.DeleteObjectAsync(PhotoBucket, stored.Key);
        }
    }

    public async Task PutIntoThePhotoBucket(string key)
    {
        using var s3 = ConnectToThePhotoStore();
        await s3.PutObjectAsync(
            new PutObjectRequest
            {
                BucketName = PhotoBucket,
                Key = key,
                ContentBody = "not a photo",
            }
        );
    }

    public void SignIn(OwnerId owner) => CurrentOwner.Id = owner;

    public void SignOut() => CurrentOwner.Id = null;

    public async ValueTask DisposeAsync()
    {
        if (services is not null)
        {
            await services.DisposeAsync();
        }

        await Task.WhenAll(database.DisposeAsync().AsTask(), photoStore.DisposeAsync().AsTask());
    }

    private async Task CreatePublicPhotoBucket()
    {
        using var s3 = ConnectToThePhotoStore();
        await s3.PutBucketAsync(new PutBucketRequest { BucketName = PhotoBucket });
        await s3.PutBucketPolicyAsync(
            new PutBucketPolicyRequest
            {
                BucketName = PhotoBucket,
                Policy = $$"""
                {"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"AWS":["*"]},"Action":["s3:GetObject"],"Resource":["arn:aws:s3:::{{PhotoBucket}}/*"]}]}
                """,
            }
        );
    }

    private AmazonS3Client ConnectToThePhotoStore() =>
        new(
            PhotoStoreAccessKey,
            PhotoStoreSecretKey,
            new AmazonS3Config { ServiceURL = PhotoStoreEndpoint.ToString(), ForcePathStyle = true }
        );

    private static InvalidOperationException NotInitialized() =>
        new("The test host is used before xUnit initialized it.");
}
