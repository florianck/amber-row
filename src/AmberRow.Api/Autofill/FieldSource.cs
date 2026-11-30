namespace AmberRow.Api.Autofill;

using System.Text.Json.Serialization;

[JsonConverter(typeof(JsonStringEnumConverter<FieldSource>))]
internal enum FieldSource
{
    [JsonStringEnumMemberName("label")]
    Label,

    [JsonStringEnumMemberName("model-knowledge")]
    ModelKnowledge,
}
