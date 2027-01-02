namespace AmberRow.Infrastructure.Persistence;

using AmberRow.Application;
using AmberRow.Domain;
using AmberRow.Domain.Auth;
using AmberRow.Domain.Autofill;
using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;
using AmberRow.Domain.Tastings;
using AmberRow.Infrastructure.Auth;
using AmberRow.Infrastructure.Autofill;
using AmberRow.Infrastructure.Bottles;
using AmberRow.Infrastructure.Cabinets;
using AmberRow.Infrastructure.Tastings;
using Microsoft.AspNetCore.DataProtection.EntityFrameworkCore;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

internal sealed class AmberRowDbContext(
    DbContextOptions<AmberRowDbContext> options,
    DomainEventDispatcher dispatcher,
    ICurrentOwner currentOwner
) : IdentityUserContext<OwnerAccount, Guid>(options), IDataProtectionKeyContext, IUnitOfWork
{
    private readonly List<IHasDomainEvents> enlisted = [];

    public DbSet<DataProtectionKey> DataProtectionKeys => Set<DataProtectionKey>();

    public DbSet<Invitation> Invitations => Set<Invitation>();

    public DbSet<Cabinet> Cabinets => Set<Cabinet>();

    public DbSet<Bottle> Bottles => Set<Bottle>();

    public DbSet<AutofillAllowance> AutofillAllowances => Set<AutofillAllowance>();

    public DbSet<AutofillBudget> AutofillBudgets => Set<AutofillBudget>();

    public DbSet<LookupAllowance> LookupAllowances => Set<LookupAllowance>();

    public DbSet<LookupBudget> LookupBudgets => Set<LookupBudget>();

    public DbSet<Tasting> Tastings => Set<Tasting>();

    public DbSet<TastingAllowance> TastingAllowances => Set<TastingAllowance>();

    public DbSet<TastingBudget> TastingBudgets => Set<TastingBudget>();

    // EF Core reads a query filter's context members anew for every query, so each request sees its own Owner.
    private OwnerId? SignedInOwner => currentOwner.Id;

    public void EnlistUntracked(IHasDomainEvents aggregate) => enlisted.Add(aggregate);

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
        builder.MapCabinets(cabinet =>
            cabinet.Members.Any(member => member.Owner == SignedInOwner)
        );
        builder.MapBottles(bottle =>
            Cabinets.Any(cabinet =>
                cabinet.Id == bottle.Cabinet
                && cabinet.Members.Any(member => member.Owner == SignedInOwner)
            )
        );
        builder.MapAutofillAllowances();
        builder.MapAutofillBudgets();
        builder.MapLookupAllowances();
        builder.MapLookupBudgets();
        builder.MapTastings(tasting =>
            Cabinets.Any(cabinet =>
                cabinet.Id == tasting.Cabinet
                && cabinet.Members.Any(member => member.Owner == SignedInOwner)
            )
        );
        builder.MapTastingAllowances();
        builder.MapTastingBudgets();
    }

    Task IUnitOfWork.SaveChanges(CancellationToken cancellationToken) =>
        SaveChangesAsync(cancellationToken);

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
