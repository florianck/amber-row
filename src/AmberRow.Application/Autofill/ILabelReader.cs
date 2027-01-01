namespace AmberRow.Application.Autofill;

using AmberRow.Domain;
using AmberRow.Domain.Autofill;

public interface ILabelReader
{
    Task<Result<LabelReading>> Read(
        IReadOnlyList<Photo> photos,
        bool labelOnly,
        CancellationToken cancellationToken
    );
}
