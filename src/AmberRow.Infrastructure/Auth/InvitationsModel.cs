namespace AmberRow.Infrastructure.Auth;

using AmberRow.Domain.Auth;
using AmberRow.Domain.Cabinets;
using AmberRow.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

internal static class InvitationsModel
{
    public const string Table = "invitations";

    private static readonly ValueConverter<CabinetId, Guid> CabinetIdConverter = new(
        id => id.Value,
        value => new CabinetId(value)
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
                .HasConversion(OwnerColumns.OwnerIdConverter)
                .HasColumnName("sender_id");
            invitation
                .Property(sent => sent.Accepter)
                .HasConversion(OwnerColumns.OwnerIdConverter)
                .HasColumnName("accepter_id");
            invitation
                .Property(sent => sent.TokenHash)
                .HasConversion(hash => hash.Value, value => new InvitationTokenHash(value))
                .HasMaxLength(64);
            invitation
                .Property(sent => sent.Cabinet)
                .HasConversion(CabinetIdConverter)
                .HasColumnName("cabinet_id");
            invitation.HasIndex(sent => sent.TokenHash).IsUnique();
            invitation.HasIndex(sent => sent.Sender);
            invitation.HasIndex(sent => sent.Cabinet);
            invitation.Ignore(sent => sent.DomainEvents);
        });

    // The foreign keys set a deleted Owner's side of an Invitation to null, so this removes the rows that would then link nobody.
    public static Task RemoveThoseLeftWithoutAnOwner(
        AmberRowDbContext db,
        OwnerId deleted,
        CancellationToken cancellationToken
    ) =>
        db
            .Invitations.Where(invitation =>
                (invitation.Sender == deleted && invitation.Accepter == null)
                || (invitation.Accepter == deleted && invitation.Sender == null)
            )
            .ExecuteDeleteAsync(cancellationToken);
}
