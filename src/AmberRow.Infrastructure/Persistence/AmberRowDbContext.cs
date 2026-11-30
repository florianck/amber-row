namespace AmberRow.Infrastructure.Persistence;

using AmberRow.Domain;
using AmberRow.Domain.Auth;
using AmberRow.Infrastructure.Auth;
using Microsoft.AspNetCore.DataProtection.EntityFrameworkCore;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

internal sealed class AmberRowDbContext(
    DbContextOptions<AmberRowDbContext> options,
    DomainEventDispatcher dispatcher
) : IdentityUserContext<OwnerAccount, Guid>(options), IDataProtectionKeyContext
{
    private readonly List<IHasDomainEvents> enlisted = [];

    public DbSet<DataProtectionKey> DataProtectionKeys => Set<DataProtectionKey>();

    public DbSet<Invitation> Invitations => Set<Invitation>();

    // For an aggregate whose rows EF maps to another type, such as the Owner, whose rows belong to Identity's OwnerAccount.
    public void Enlist(IHasDomainEvents aggregate) => enlisted.Add(aggregate);

    public override async Task<int> SaveChangesAsync(
        bool acceptAllChangesOnSuccess,
        CancellationToken cancellationToken = default
    )
    {
        if (!AnyEventRaised())
        {
            return await base.SaveChangesAsync(acceptAllChangesOnSuccess, cancellationToken);
        }

        await using var transaction = Database.CurrentTransaction is null
            ? await Database.BeginTransactionAsync(cancellationToken)
            : null;
        await dispatcher.DispatchUntilNoneAreRaised(TakeRaisedEvents, cancellationToken);
        var saved = await base.SaveChangesAsync(acceptAllChangesOnSuccess, cancellationToken);
        enlisted.Clear();
        if (transaction is not null)
        {
            await transaction.CommitAsync(cancellationToken);
        }

        return saved;
    }

    public override int SaveChanges(bool acceptAllChangesOnSuccess) =>
        AnyEventRaised()
            ? throw new InvalidOperationException(
                "Domain event handlers run asynchronously, so changes that raised events are saved with SaveChangesAsync."
            )
            : base.SaveChanges(acceptAllChangesOnSuccess);

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);
        builder.MapOwnerAccounts();
        builder.MapInvitations();
    }

    private IEnumerable<IHasDomainEvents> Aggregates() =>
        ChangeTracker
            .Entries<IHasDomainEvents>()
            .Select(entry => entry.Entity)
            .Concat(enlisted)
            .Distinct();

    private bool AnyEventRaised() =>
        Aggregates().Any(aggregate => aggregate.DomainEvents.Raised.Count > 0);

    private IReadOnlyList<IDomainEvent> TakeRaisedEvents() =>
        [.. Aggregates().SelectMany(aggregate => aggregate.DomainEvents.TakeAll())];
}
