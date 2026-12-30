namespace AmberRow.Api.Tastings;

using System.Text.Json.Serialization;

[JsonUnmappedMemberHandling(JsonUnmappedMemberHandling.Disallow)]
internal sealed record NewLineUpEntry
{
    public Guid? DramId { get; init; }

    public Guid? BottleId { get; init; }
}
