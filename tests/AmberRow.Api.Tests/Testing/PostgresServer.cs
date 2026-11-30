[assembly: AssemblyFixture(typeof(AmberRow.Api.Tests.Testing.PostgresServer))]

namespace AmberRow.Api.Tests.Testing;

using AmberRow.Application;
using AmberRow.Infrastructure;
using DotNet.Testcontainers.Configurations;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using Testcontainers.PostgreSql;

public sealed class PostgresServer : IAsyncLifetime
{
    private const string Template = "amberrow_template";

    private readonly PostgreSqlContainer container;

    public PostgresServer()
    {
        // Docker Hub rate-limits anonymous pulls; mirror.gcr.io serves the same images.
        TestcontainersSettings.HubImageNamePrefix = "mirror.gcr.io";
        container = new PostgreSqlBuilder("postgres:18.7-alpine").Build();
    }

    public async ValueTask InitializeAsync()
    {
        await container.StartAsync();
        await Execute($"CREATE DATABASE {Template}");
        await using (
            var services = new ServiceCollection()
                .AddLogging()
                .AddSingleton<ICurrentOwner, NobodySignedIn>()
                .AddInfrastructure(
                    new ConfigurationBuilder()
                        .AddInMemoryCollection(
                            new Dictionary<string, string?>(StringComparer.Ordinal)
                            {
                                ["ConnectionStrings:AmberRow"] = ConnectionStringTo(Template),
                            }
                        )
                        .Build()
                )
                .BuildServiceProvider()
        )
        {
            await services.MigrateDatabase(CancellationToken.None);
        }

        // A template database can be copied only while nobody is connected to it.
        NpgsqlConnection.ClearAllPools();
    }

    public async Task<string> CreateMigratedDatabase()
    {
        var database = $"amberrow_{Guid.NewGuid():N}";
        await Execute($"CREATE DATABASE {database} TEMPLATE {Template}");
        return ConnectionStringTo(database);
    }

    public async Task<AmberRowApp> StartApp(
        TimeProvider? clock = null,
        PhotoStoreServer? photoStore = null
    ) => new(await CreateMigratedDatabase(), clock, photoStore);

    public async Task<ProductionApp> StartProductionApp(
        IEnumerable<KeyValuePair<string, string>> settings,
        Action<IServiceCollection> services
    ) => new(await CreateMigratedDatabase(), settings, services);

    public ValueTask DisposeAsync() => container.DisposeAsync();

    private string ConnectionStringTo(string database) =>
        new NpgsqlConnectionStringBuilder(container.GetConnectionString())
        {
            Database = database,
        }.ConnectionString;

    private async Task Execute(string sql)
    {
        var result = await container.ExecScriptAsync(sql);
        if (result.ExitCode != 0)
        {
            throw new InvalidOperationException($"'{sql}' failed: {result.Stderr}");
        }
    }
}
