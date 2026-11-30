namespace AmberRow.Infrastructure.Auth;

using AmberRow.Domain.Auth;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

internal static class InvitationsModel
{
    public const string Table = "invitations";

    private static readonly ValueConverter<OwnerId, Guid> OwnerIdColumn = new(
        id => id.Value,
        value => new OwnerId(value)
    );

    public static void MapInvitations(this ModelBuilder model) =>
        model.Entity<Invitation>(invitation =>
        {
            invitation.ToTable(Table);
            invitation.HasKey(sent => sent.Id);
            invitation
                .Property(sent => sent.Id)
                .HasConversion(id => id.Value, value => new InvitationId(value))
                .ValueGeneratedNever();
            invitation
                .Property(sent => sent.Sender)
                .HasConversion(OwnerIdColumn)
                .HasColumnName("sender_id");
            invitation
                .Property(sent => sent.Accepter)
                .HasConversion(OwnerIdColumn)
                .HasColumnName("accepter_id");
            invitation
                .Property(sent => sent.TokenHash)
                .HasConversion(hash => hash.Value, value => new InvitationTokenHash(value))
                .HasMaxLength(64);
            invitation.HasIndex(sent => sent.TokenHash).IsUnique();
            invitation.HasIndex(sent => sent.Sender);
        });
}
