namespace AmberRow.Api.Tastings;

using System.Text.Json.Serialization;

[JsonUnmappedMemberHandling(JsonUnmappedMemberHandling.Disallow)]
internal sealed record NewCompletion
{
    public Guid? FavouriteDramId { get; init; }
}
