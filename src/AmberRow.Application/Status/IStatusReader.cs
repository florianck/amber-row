namespace AmberRow.Application.Status;

public interface IStatusReader
{
    Task<string> ReadSchema(CancellationToken cancellationToken);
}
