namespace AmberRow.AutofillEval;

using System.Text.Json;
using AmberRow.Domain;

internal sealed record EvalCase(
    string Name,
    IReadOnlyList<FileInfo> Photos,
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
        var photos = PhotoNames(name)
            .Select(photo => PhotoNamed(folder, photo))
            .OfType<FileInfo>()
            .ToList();
        if (photos.Count == 0)
        {
            throw new InvalidOperationException(
                $"{expected.Name} has no photo named {name}.jpg, .png or .webp."
            );
        }

        var fields = JsonSerializer.Deserialize<Dictionary<string, JsonElement>>(
            File.ReadAllText(expected.FullName)
        ) ?? throw new InvalidOperationException($"{expected.Name} holds no expected fields.");
        return new EvalCase(name, photos, fields);
    }

    private static IEnumerable<string> PhotoNames(string name) =>
        [
            name,
            .. Enumerable.Range(2, Photo.MaximumPerBottle - 1).Select(number => $"{name}.{number}"),
        ];

    private static FileInfo? PhotoNamed(DirectoryInfo folder, string photo) =>
        PhotoExtensions
            .Select(extension => new FileInfo(Path.Combine(folder.FullName, photo + extension)))
            .FirstOrDefault(candidate => candidate.Exists);
}
