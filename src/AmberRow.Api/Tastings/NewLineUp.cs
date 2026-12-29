namespace AmberRow.Api.Tastings;

using System.Text.Json.Serialization;
using AmberRow.Domain;
using AmberRow.Domain.Bottles;
using AmberRow.Domain.Tastings;

[JsonUnmappedMemberHandling(JsonUnmappedMemberHandling.Disallow)]
internal sealed record NewLineUp
{
    public IReadOnlyList<NewLineUpEntry>? Drams { get; init; }

    public Result<IReadOnlyList<LineUpEntry>> ToDomain()
    {
        var entries = new List<LineUpEntry>();
        foreach (var named in Drams ?? [])
        {
            if (
                LineUpEntry
                    .Of(
                        named?.DramId is { } dram ? new DramId(dram) : null,
                        named?.BottleId is { } bottle ? new BottleId(bottle) : null
                    )
                    .IsFailure(out var refused, out var entry)
            )
            {
                return refused;
            }

            entries.Add(entry);
        }

        return entries;
    }
}
