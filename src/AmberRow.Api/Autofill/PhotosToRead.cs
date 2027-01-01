namespace AmberRow.Api.Autofill;

using AmberRow.Domain;

internal sealed record PhotosToRead(string[] Photos, bool LabelOnly = false)
{
    public Result<PhotoKey[]> Keys()
    {
        var keys = new List<PhotoKey>();
        // System.Text.Json leaves a property the body lacks null, whatever its declared type.
        foreach (var typed in Photos ?? [])
        {
            if (PhotoKey.Parse(typed).IsFailure(out var invalid, out var key))
            {
                return invalid;
            }

            keys.Add(key);
        }

        return keys.ToArray();
    }
}
