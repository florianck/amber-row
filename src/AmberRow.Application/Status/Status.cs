namespace AmberRow.Application.Status;

public sealed class Status(IStatusReader reader, BuildVersion buildVersion)
{
    public async Task<StatusReport> Read(CancellationToken cancellationToken) =>
        new(buildVersion.Value, await reader.ReadSchema(cancellationToken));
}
