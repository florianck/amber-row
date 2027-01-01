namespace AmberRow.Application.Tests.Testing;

using AmberRow.Application.Autofill;
using AmberRow.Domain;
using AmberRow.Domain.Autofill;

public sealed class FakeLabelReader : ILabelReader
{
    private Func<Task<Result<LabelReading>>> answer = () =>
        Task.FromResult<Result<LabelReading>>(LabelReading.NothingRecognised);

    private readonly List<IReadOnlyList<Photo>> read = [];

    private readonly List<(int Count, TaskCompletionSource Started)> awaitedReads = [];

    public IReadOnlyList<IReadOnlyList<Photo>> Read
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

    public void FailsWhen(Task released) =>
        answer = async () =>
        {
            await released;
            return AutofillErrors.ReadingFailed;
        };

    public Task ReadsStarted(int count)
    {
        lock (read)
        {
            if (read.Count >= count)
            {
                return Task.CompletedTask;
            }

            var started = new TaskCompletionSource(
                TaskCreationOptions.RunContinuationsAsynchronously
            );
            awaitedReads.Add((count, started));
            return started.Task;
        }
    }

    public void Reset()
    {
        lock (read)
        {
            read.Clear();
            awaitedReads.Clear();
        }

        answer = () => Task.FromResult<Result<LabelReading>>(LabelReading.NothingRecognised);
    }

    Task<Result<LabelReading>> ILabelReader.Read(
        IReadOnlyList<Photo> photos,
        bool labelOnly,
        CancellationToken cancellationToken
    )
    {
        var answered = answer();
        lock (read)
        {
            read.Add([.. photos]);
            foreach (var (_, started) in awaitedReads.Where(awaited => awaited.Count <= read.Count))
            {
                started.SetResult();
            }

            awaitedReads.RemoveAll(awaited => awaited.Count <= read.Count);
        }

        return answered;
    }
}
