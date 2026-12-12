namespace AmberRow.Infrastructure.Persistence;

using AmberRow.Domain.Auth;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

internal static class OwnerColumns
{
    public const string MembershipFilter = "membership";

    public static readonly ValueConverter<OwnerId, Guid> OwnerIdConverter = new(
        id => id.Value,
        value => new OwnerId(value)
    );
}
