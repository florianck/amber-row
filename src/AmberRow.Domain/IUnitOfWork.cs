namespace AmberRow.Domain;

public interface IUnitOfWork
{
    Task SaveChanges(CancellationToken cancellationToken);
}
