namespace AmberRow.Api.Bottles;

using System.Text.Json.Serialization;

[JsonConverter(typeof(JsonStringEnumConverter<SpiritCategory>))]
internal enum SpiritCategory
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
