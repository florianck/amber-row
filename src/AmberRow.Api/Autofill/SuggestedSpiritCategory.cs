namespace AmberRow.Api.Autofill;

using System.Text.Json.Serialization;

[JsonConverter(typeof(JsonStringEnumConverter<SuggestedSpiritCategory>))]
internal enum SuggestedSpiritCategory
{
    [JsonStringEnumMemberName("whisky")]
    Whisky,

    [JsonStringEnumMemberName("brandy-and-cognac")]
    BrandyAndCognac,

    [JsonStringEnumMemberName("rum")]
    Rum,

    [JsonStringEnumMemberName("gin")]
    Gin,

    [JsonStringEnumMemberName("vodka")]
    Vodka,

    [JsonStringEnumMemberName("tequila-and-mezcal")]
    TequilaAndMezcal,

    [JsonStringEnumMemberName("liqueur")]
    Liqueur,

    [JsonStringEnumMemberName("other")]
    Other,
}
