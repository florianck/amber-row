namespace AmberRow.Application;

using AmberRow.Domain;

public interface IReceipts
{
    string Issue(IReadOnlyList<ProvenValue> proven);

    /// <returns>Null if the Receipt cannot be read.</returns>
    IReadOnlyList<ProvenValue>? Open(string receipt);
}
