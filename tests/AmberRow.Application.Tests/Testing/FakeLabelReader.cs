namespace AmberRow.Application.Tests.Testing;

using AmberRow.Application.Autofill;
using AmberRow.Domain;
using AmberRow.Domain.Autofill;

public sealed class FakeLabelReader : ILabelReader
{
    private Func<Task<Result<LabelReading>>> answer = () =>
        Task.FromResult<Result<LabelReading>>(LabelReading.NothingRecognised);

    private readonly List<Photo> read = [];

    public IReadOnlyList<Photo> Read
    {
        get
        {
            lock (read)
            {
                return [.. read];
            }
        }
    }

    public void AnswersWith(LabelReading reading) =>
        answer = () => Task.FromResult<Result<LabelReading>>(reading);

    public void Fails() =>
        answer = () => Task.FromResult<Result<LabelReading>>(AutofillErrors.ReadingFailed);

    public void Throws(Exception exception) =>
        answer = () => Task.FromException<Result<LabelReading>>(exception);

    public void AnswersWhen(Task released, LabelReading reading) =>
        answer = async () =>
        {
            await released;
            return reading;
        };

    public void Reset()
    {
        read.Clear();
        answer = () => Task.FromResult<Result<LabelReading>>(LabelReading.NothingRecognised);
    }

    Task<Result<LabelReading>> ILabelReader.Read(Photo photo, CancellationToken cancellationToken)
    {
        lock (read)
        {
            read.Add(photo);
        }

        return answer();
    }
}
