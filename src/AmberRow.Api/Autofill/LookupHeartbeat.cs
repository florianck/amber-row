namespace AmberRow.Api.Autofill;

internal sealed record LookupHeartbeat(TimeSpan Silence)
{
    // Proxies and phones drop a connection that stays silent.
    public static TimeSpan Default => TimeSpan.FromSeconds(15);
}
