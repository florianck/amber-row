namespace AmberRow.Infrastructure.Persistence;

using Microsoft.EntityFrameworkCore;
using Npgsql;

internal static class Database
{
    public const string ConnectionStringName = "AmberRow";

    public static DbContextOptionsBuilder UseAmberRowDatabase(
        this DbContextOptionsBuilder options,
        string connectionString
    ) => options.UseNpgsql(WithoutGssEncryption(connectionString)).UseSnakeCaseNamingConvention();

    // Npgsql tries GSS encryption first by default, which needs libgssapi_krb5 that the .NET runtime images lack;
    // Neon and the local Postgres only offer TLS.
    private static string WithoutGssEncryption(string connectionString) =>
        new NpgsqlConnectionStringBuilder(connectionString)
        {
            GssEncryptionMode = GssEncryptionMode.Disable,
        }.ConnectionString;
}
