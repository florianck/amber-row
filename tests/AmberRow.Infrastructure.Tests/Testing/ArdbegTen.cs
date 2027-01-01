namespace AmberRow.Infrastructure.Tests.Testing;

using System.Text.Json;
using System.Text.Json.Nodes;
using AmberRow.Domain.Autofill;
using static AmberRow.Infrastructure.Tests.Testing.LookupAnswers;

public static class ArdbegTen
{
    public const string Url = "https://www.ardbeg.com/products/ten";

    public const string PageText = """
        # Ardbeg Ten

        Ardbeg is distilled on Islay in Scotland.

        ## Nose
        Nose: peat smoke and lemon.

        Palate: treacle and black pepper.

        Finish: long and smoky.

        Matured in ex-bourbon barrels at the distillery.
        """;

    // Only the texts are open, so one round can prove everything.
    public static readonly LabelFacts Labelled = new("Ardbeg 10")
    {
        AlcoholByVolume = 46,
        Producer = "Ardbeg",
        Style = "Single Malt",
        Country = "GB",
        Region = "Islay",
        AgeInYears = 10,
    };

    public const string Casks = "Matured in ex-bourbon barrels at the distillery.";

    public static JsonObject Nose() =>
        Field("nose", "Torfrauch, Zitrone", Url, "Nose: peat smoke and lemon.");

    public static JsonObject Palate() =>
        Field("palate", "Melasse, Schwarzer Pfeffer", Url, "Palate: treacle and black pepper.");

    public static JsonObject Finish() =>
        Field("finish", "lang, rauchig", Url, "Finish: long and smoky.");

    public static JsonObject Description() =>
        Field("description", "Er reift in Ex-Bourbon-Fässern.", Url, Casks);

    public static IEnumerable<string?> Asked(JsonElement request) =>
        request
            .GetProperty("messages")
            .EnumerateArray()
            .Select(message => message.GetProperty("content").GetString());

    public static IEnumerable<string?> AskedFields(JsonElement request) =>
        request
            .GetProperty("output_config")
            .GetProperty("format")
            .GetProperty("schema")
            .GetProperty("properties")
            .GetProperty("fields")
            .GetProperty("items")
            .GetProperty("properties")
            .GetProperty("field")
            .GetProperty("enum")
            .EnumerateArray()
            .Select(field => field.GetString());
}
