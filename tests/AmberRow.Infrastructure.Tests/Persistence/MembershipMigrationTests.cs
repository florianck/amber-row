namespace AmberRow.Infrastructure.Tests.Persistence;

using AmberRow.Application;
using AmberRow.Domain.Auth;
using AmberRow.Infrastructure;
using DotNet.Testcontainers.Configurations;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using Testcontainers.PostgreSql;

public sealed class MembershipMigrationTests : IAsyncLifetime
{
    private const string MigrationBeforeMembers = "20261130193904_AddAutofillBudgets";
    private const string BottlesQuery =
        "SELECT id::text || ' ' || cabinet_id::text || ' ' || name FROM bottles";
    private const string MembersQuery =
        "SELECT cabinet_id::text || ' ' || owner_id::text FROM cabinet_members";

    private static readonly Guid Florian = Guid.NewGuid();
    private static readonly Guid Niko = Guid.NewGuid();
    private static readonly Guid FloriansHome = Guid.NewGuid();
    private static readonly Guid FloriansOffice = Guid.NewGuid();
    private static readonly Guid NikosHome = Guid.NewGuid();

    private readonly PostgreSqlContainer database;

    public MembershipMigrationTests()
    {
        // Docker Hub rate-limits anonymous pulls; mirror.gcr.io serves the same images.
        TestcontainersSettings.HubImageNamePrefix = "mirror.gcr.io";
        database = new PostgreSqlBuilder("postgres:18.7-alpine").Build();
    }

    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    public async ValueTask InitializeAsync() => await database.StartAsync(Cancellation);

    public ValueTask DisposeAsync() => database.DisposeAsync();

    [Fact]
    public async Task Every_Cabinet_gets_its_former_Owner_as_sole_Member_and_keeps_every_Bottle()
    {
        await using var services = Services();
        await services.MigrateDatabaseTo(MigrationBeforeMembers, Cancellation);
        await Seed();
        var bottlesBefore = await Rows(connection => new NpgsqlCommand(BottlesQuery, connection));

        await services.MigrateDatabase(Cancellation);

        Assert.Equivalent(
            new[]
            {
                $"{FloriansHome} {Florian}",
                $"{FloriansOffice} {Florian}",
                $"{NikosHome} {Niko}",
            },
            await Rows(connection => new NpgsqlCommand(MembersQuery, connection))
        );
        Assert.Equivalent(
            bottlesBefore,
            await Rows(connection => new NpgsqlCommand(BottlesQuery, connection))
        );
    }

    private ServiceProvider Services() =>
        new ServiceCollection()
            .AddLogging()
            .AddSingleton<ICurrentOwner, NobodySignedIn>()
            .AddInfrastructure(
                new ConfigurationBuilder()
                    .AddInMemoryCollection(
                        new Dictionary<string, string?>(StringComparer.Ordinal)
                        {
                            ["ConnectionStrings:AmberRow"] = database.GetConnectionString(),
                        }
                    )
                    .Build()
            )
            .BuildServiceProvider();

    private async Task Seed()
    {
        await using var connection = new NpgsqlConnection(database.GetConnectionString());
        await connection.OpenAsync(Cancellation);
        await using var command = new NpgsqlCommand(
            """
            INSERT INTO owners (id, user_name, normalized_user_name, recovery_code_hash)
            VALUES (@florian, 'florian', 'FLORIAN', 'hash'), (@niko, 'niko', 'NIKO', 'hash');
            INSERT INTO cabinets (id, owner_id, name)
            VALUES (@floriansHome, @florian, 'Zuhause'),
                   (@floriansOffice, @florian, 'Büro'),
                   (@nikosHome, @niko, 'Zuhause');
            INSERT INTO bottles (id, owner_id, cabinet_id, name, spirit_category, is_off_menu, is_finished, source_language)
            VALUES (gen_random_uuid(), @florian, @floriansHome, 'Lagavulin 16', 'Whisky', false, false, 'de'),
                   (gen_random_uuid(), @florian, @floriansHome, 'Metaxa 12 Stars', 'BrandyAndCognac', false, true, 'de'),
                   (gen_random_uuid(), @florian, @floriansOffice, 'Talisker 10', 'Whisky', true, false, 'de'),
                   (gen_random_uuid(), @niko, @nikosHome, 'Hennessy VSOP', 'BrandyAndCognac', false, false, 'de');
            """,
            connection
        );
        command.Parameters.AddWithValue("florian", Florian);
        command.Parameters.AddWithValue("niko", Niko);
        command.Parameters.AddWithValue("floriansHome", FloriansHome);
        command.Parameters.AddWithValue("floriansOffice", FloriansOffice);
        command.Parameters.AddWithValue("nikosHome", NikosHome);
        await command.ExecuteNonQueryAsync(Cancellation);
    }

    private async Task<List<string>> Rows(Func<NpgsqlConnection, NpgsqlCommand> query)
    {
        await using var connection = new NpgsqlConnection(database.GetConnectionString());
        await connection.OpenAsync(Cancellation);
        await using var command = query(connection);
        await using var reader = await command.ExecuteReaderAsync(Cancellation);
        var rows = new List<string>();
        while (await reader.ReadAsync(Cancellation))
        {
            rows.Add(reader.GetString(0));
        }

        return rows;
    }

    private sealed class NobodySignedIn : ICurrentOwner
    {
        public OwnerId? Id => null;
    }
}
