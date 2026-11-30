namespace AmberRow.Infrastructure.Tests.Testing;

using System.Runtime.CompilerServices;
using QuestPDF.Fluent;
using QuestPDF.Infrastructure;

public static class PageSnapshots
{
    private const int RasterDpi = 96;

    public static void MatchTheApprovedPages(
        IDocument document,
        [CallerFilePath] string testFile = "",
        [CallerMemberName] string test = ""
    )
    {
        var directory = Path.Combine(
            Path.GetDirectoryName(testFile)
                ?? throw new InvalidOperationException("The test file has no directory."),
            "Snapshots"
        );
        var pages = document
            .GenerateImages(
                new ImageGenerationSettings { ImageFormat = ImageFormat.Png, RasterDpi = RasterDpi }
            )
            .ToList();
        var changed = pages
            .Select((png, index) => (png, name: $"{test}.{index + 1}"))
            .Where(page => !Matches(directory, page.name, page.png))
            .Select(page => page.name)
            .ToList();
        Assert.True(
            changed.Count == 0,
            $"These pages differ from their approved snapshots in {directory}: {string.Join(", ", changed)}. "
                + "Look at each *.received.png; if it is right, rename it to *.verified.png."
        );
    }

    private static bool Matches(string directory, string name, byte[] png)
    {
        var verified = Path.Combine(directory, $"{name}.verified.png");
        var received = Path.Combine(directory, $"{name}.received.png");
        if (File.Exists(verified) && File.ReadAllBytes(verified).AsSpan().SequenceEqual(png))
        {
            File.Delete(received);
            return true;
        }

        Directory.CreateDirectory(directory);
        File.WriteAllBytes(received, png);
        return false;
    }
}
