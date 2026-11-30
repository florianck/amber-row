namespace AmberRow.Api.Auth;

using System.Text.Json.Serialization;

[JsonConverter(typeof(JsonStringEnumConverter<InvitationStatus>))]
internal enum InvitationStatus
{
    [JsonStringEnumMemberName("open")]
    Open,

    [JsonStringEnumMemberName("accepted")]
    Accepted,

    [JsonStringEnumMemberName("withdrawn")]
    Withdrawn,

    [JsonStringEnumMemberName("expired")]
    Expired,
}
