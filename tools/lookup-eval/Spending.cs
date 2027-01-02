namespace AmberRow.LookupEval;

internal sealed class Spending(decimal limit)
{
    private readonly Lock gate = new();
    private decimal reserved;

    public decimal Dollars { get; private set; }

    public bool Refused { get; private set; }

    /// <returns>Books what the call cost, or null for a call without a complete answer. No booking means no money.</returns>
    public Action<decimal?>? Reserve(decimal atMost)
    {
        lock (gate)
        {
            if (Dollars + reserved + atMost > limit)
            {
                Refused = true;
                return null;
            }

            reserved += atMost;
            return dollars => Settle(atMost, dollars);
        }
    }

    private void Settle(decimal atMost, decimal? dollars)
    {
        lock (gate)
        {
            reserved -= atMost;
            Dollars += dollars ?? atMost;
        }
    }
}
