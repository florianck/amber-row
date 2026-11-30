namespace AmberRow.Application.Autofill;

using AmberRow.Domain;
using AmberRow.Domain.Autofill;

public interface ILabelReader
{
    Task<Result<LabelReading>> Read(Photo photo, CancellationToken cancellationToken);
}
