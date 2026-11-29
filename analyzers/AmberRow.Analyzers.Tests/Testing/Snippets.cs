namespace AmberRow.Analyzers.Tests.Testing;

using System.Collections.Frozen;

// Inputs that contain the constructs the repository gates ban in C# files live in Snippets/*.txt,
// sections headed by a line "=== <name>".
internal static class Snippets
{
    private const string Header = "=== ";

    private static readonly FrozenDictionary<string, string> All = Directory
        .GetFiles(Path.Combine(AppContext.BaseDirectory, "Snippets"), "*.txt")
        .SelectMany(file => Sections(File.ReadAllText(file)))
        .ToFrozenDictionary(StringComparer.Ordinal);

    public static string Named(string name) =>
        All.TryGetValue(name, out var snippet)
            ? snippet
            : throw new KeyNotFoundException($"No snippet is named '{name}'.");

    private static IEnumerable<KeyValuePair<string, string>> Sections(string text) =>
        text.Split('\n')
            .Aggregate(new List<(string Name, List<string> Lines)>(), (sections, line) =>
            {
                if (line.StartsWith(Header, StringComparison.Ordinal))
                {
                    sections.Add((line[Header.Length..].Trim(), []));
                }
                else if (sections.Count > 0)
                {
                    sections[^1].Lines.Add(line);
                }

                return sections;
            })
            .Select(section =>
                KeyValuePair.Create(section.Name, string.Join('\n', section.Lines).Trim())
            );
}
