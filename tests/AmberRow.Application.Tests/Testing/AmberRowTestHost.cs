[assembly: AssemblyFixture(typeof(AmberRow.Application.Tests.Testing.AmberRowTestHost))]

// Test classes share one database that each class resets, so they must not run concurrently.
[assembly: Xunit.v3.Parallelization(Mode = Xunit.Sdk.ParallelMode.None)]

namespace AmberRow.Application.Tests.Testing;

using Amazon.S3;
using Amazon.S3.Model;
using AmberRow.Application;
using AmberRow.Application.Autofill;
using AmberRow.Application.ErrorReporting;
using AmberRow.Application.Tastings;
using AmberRow.Domain.Auth;
using AmberRow.Domain.Auth.Events;
using AmberRow.Domain.Autofill;
using AmberRow.Domain.Cabinets.Events;
using AmberRow.Domain.Tastings;
using AmberRow.Infrastructure;
using DotNet.Testcontainers.Builders;
using DotNet.Testcontainers.Configurations;
using DotNet.Testcontainers.Containers;
using Microsoft.AspNetCore.Identity;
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

    public const int Allowance = 3;
    public const int Budget = 5;
    public const int TastingAllowance = 2;
    public const int TastingBudget = 3;
    public const string PublicBaseUrl = "https://amber-row.test";

    public const string PhotoStoreAccessKey = "amberrow";
    public const string PhotoStoreSecretKey = "amberrow-secret";
    public const string PhotoBucket = "photos";
    private const int PhotoStorePort = 9000;

    // Stryker.NET runs every mutant's tests in the same test process, and xUnit builds the assembly
    // fixture again for every run, so the containers start once per process, not once per run.
    private static readonly Lazy<Task<Containers>> SharedContainers = new(Containers.Start);

    private Containers? containers;
    private ServiceProvider? services;
    private Respawner? respawner;

    public IServiceProvider Services => services ?? throw NotInitialized();

    public FakeClock Clock { get; } = new();

    public FakeLabelReader LabelReader { get; } = new();

    public FakeBottleLookup BottleLookup { get; } = new();

    public FakeTastingAdvisor TastingAdvisor { get; } = new();

    public RecordedDomainEvents DomainEvents { get; } = new();

    public SignedInOwner CurrentOwner { get; } = new();

    public string ConnectionString =>
        (containers ?? throw NotInitialized()).Database.GetConnectionString();

    public Uri PhotoStoreEndpoint => (containers ?? throw NotInitialized()).PhotoStoreEndpoint;

    public Uri PhotoBucketAddress => new(PhotoStoreEndpoint, $"{PhotoBucket}/");

    public async ValueTask InitializeAsync()
    {
        containers = await SharedContainers.Value;

        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(
                new Dictionary<string, string?>(StringComparer.Ordinal)
                {
                    ["ConnectionStrings:AmberRow"] = ConnectionString,
                    ["PhotoStore:ServiceUrl"] = PhotoStoreEndpoint.ToString(),
                    ["PhotoStore:Bucket"] = PhotoBucket,
                    ["PhotoStore:AccessKey"] = PhotoStoreAccessKey,
                    ["PhotoStore:SecretKey"] = PhotoStoreSecretKey,
                    ["PublicBaseUrl"] = PublicBaseUrl,
                }
            )
            .Build();
        services = new ServiceCollection()
            .AddLogging()
            .AddSingleton(new BuildVersion(BuildVersion))
            .AddSingleton(new BootstrapCode(BootstrapCode))
            .AddSingleton(ErrorReporting)
            .AddSingleton(new AutofillLimits(Allowance, Budget))
            .AddSingleton(new LookupLimits())
            .AddSingleton(new TastingLimits(TastingAllowance, TastingBudget))
            .AddSingleton<TimeProvider>(Clock)
            .AddSingleton(DomainEvents)
            .AddSingleton<ICurrentOwner>(CurrentOwner)
            .AddApplication()
            .AddInfrastructure(configuration)
            // Identity hashes a password with 100,000 PBKDF2 iterations, about 80 ms each time, which
            // made hashing most of these tests' time; one iteration stores and checks passwords the same way.
            .Configure<PasswordHasherOptions>(options => options.IterationCount = 1)
            .AddSingleton<ILabelReader>(LabelReader)
            .AddSingleton<IBottleLookup>(BottleLookup)
            .AddSingleton<ITastingAdvisor>(TastingAdvisor)
            // After the features' handlers, so a failing recorder fails a reaction that has already run.
            .AddScoped<IInTransactionHandler<OwnerDeleted>, RecordingHandler<OwnerDeleted>>()
            .AddScoped<IInTransactionHandler<CabinetDeleted>, RecordingHandler<CabinetDeleted>>()
            .AddScoped<IInTransactionHandler<MembershipEnded>, RecordingHandler<MembershipEnded>>()
            .AddScoped<
                IInTransactionHandler<InvitationAccepted>,
                RecordingHandler<InvitationAccepted>
            >()
            .BuildServiceProvider(
                new ServiceProviderOptions { ValidateOnBuild = true, ValidateScopes = true }
            );

        await Services.MigrateDatabase(TestContext.Current.CancellationToken);

        respawner = await CreateRespawner();

        await ResetDatabase();
    }

    private async Task<Respawner> CreateRespawner()
    {
        await using var connection = new NpgsqlConnection(ConnectionString);
        await connection.OpenAsync();
        return await Respawner.CreateAsync(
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
        await using var connection = new NpgsqlConnection(ConnectionString);
        await connection.OpenAsync();
        await (respawner ?? throw NotInitialized()).ResetAsync(connection);
        Clock.Reset();
        LabelReader.Reset();
        TastingAdvisor.Reset();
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
    }

    private AmazonS3Client ConnectToThePhotoStore() =>
        new(
            PhotoStoreAccessKey,
            PhotoStoreSecretKey,
            new AmazonS3Config { ServiceURL = PhotoStoreEndpoint.ToString(), ForcePathStyle = true }
        );

    private static InvalidOperationException NotInitialized() =>
        new("The test host is used before xUnit initialized it.");

    private sealed class Containers
    {
        private Containers(PostgreSqlContainer database, IContainer photoStore)
        {
            Database = database;
            PhotoStore = photoStore;
        }

        public PostgreSqlContainer Database { get; }

        public IContainer PhotoStore { get; }

        public Uri PhotoStoreEndpoint =>
            new UriBuilder(
                "http",
                PhotoStore.Hostname,
                PhotoStore.GetMappedPublicPort(PhotoStorePort)
            ).Uri;

        public static async Task<Containers> Start()
        {
            // Docker Hub rate-limits anonymous pulls; mirror.gcr.io serves the same images.
            TestcontainersSettings.HubImageNamePrefix = "mirror.gcr.io";

            var containers = new Containers(
                new PostgreSqlBuilder("postgres:18.7-alpine").Build(),
                new ContainerBuilder("ghcr.io/rustfs/rustfs:1.0.7")
                    .WithEnvironment("RUSTFS_ACCESS_KEY", PhotoStoreAccessKey)
                    .WithEnvironment("RUSTFS_SECRET_KEY", PhotoStoreSecretKey)
                    .WithPortBinding(PhotoStorePort, assignRandomHostPort: true)
                    .WithWaitStrategy(
                        Wait.ForUnixContainer()
                            .UntilHttpRequestIsSucceeded(request =>
                                request.ForPort(PhotoStorePort).ForPath("/health")
                            )
                    )
                    .Build()
            );
            AppDomain.CurrentDomain.ProcessExit += (_, _) => containers.Stop();

            await Task.WhenAll(
                containers.Database.StartAsync(),
                containers.PhotoStore.StartAsync()
            );
            await containers.CreatePublicPhotoBucket();
            return containers;
        }

        private void Stop() =>
            Task.WhenAll(Database.DisposeAsync().AsTask(), PhotoStore.DisposeAsync().AsTask())
                .GetAwaiter()
                .GetResult();

        private async Task CreatePublicPhotoBucket()
        {
            using var s3 = new AmazonS3Client(
                PhotoStoreAccessKey,
                PhotoStoreSecretKey,
                new AmazonS3Config
                {
                    ServiceURL = PhotoStoreEndpoint.ToString(),
                    ForcePathStyle = true,
                }
            );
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
    }
}
