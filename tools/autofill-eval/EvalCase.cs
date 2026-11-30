namespace AmberRow.AutofillEval;

using System.Text.Json;

internal sealed record EvalCase(
    string Name,
    FileInfo Photo,
    IReadOnlyDictionary<string, JsonElement> Expected
)
{
    private static readonly string[] PhotoExtensions = [".jpg", ".jpeg", ".png", ".webp"];

    public static IReadOnlyList<EvalCase> In(DirectoryInfo folder) =>
        [
            .. folder
                .EnumerateFiles("*.json")
                .OrderBy(expected => expected.Name, StringComparer.Ordinal)
                .Select(expected => Of(folder, expected)),
        ];

    private static EvalCase Of(DirectoryInfo folder, FileInfo expected)
    {
        var name = Path.GetFileNameWithoutExtension(expected.Name);
        var photo = PhotoExtensions
            .Select(extension => new FileInfo(Path.Combine(folder.FullName, name + extension)))
            .FirstOrDefault(candidate => candidate.Exists)
            ?? throw new InvalidOperationException(
                $"{expected.Name} has no photo named {name}.jpg, .png or .webp."
            );
        var fields = JsonSerializer.Deserialize<Dictionary<string, JsonElement>>(
            File.ReadAllText(expected.FullName)
        ) ?? throw new InvalidOperationException($"{expected.Name} holds no expected fields.");
        return new EvalCase(name, photo, fields);
    }
}
