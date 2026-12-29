namespace AmberRow.Application.Tests.Testing;

using AmberRow.Application.Tastings;
using AmberRow.Domain;
using AmberRow.Domain.Tastings;

public sealed class FakeTastingAdvisor : ITastingAdvisor
{
    private readonly List<TastingQuestion> asked = [];
    private readonly List<(int Count, TaskCompletionSource Reached)> awaited = [];

    private Func<TastingQuestion, Task<Result<TastingSuggestion>>> answer = Answering;

    public IReadOnlyList<TastingQuestion> Asked
    {
        get
        {
            lock (asked)
            {
                return [.. asked];
            }
        }
    }

    public static TastingSuggestion Pouring(IEnumerable<BottleOnOffer> bottles) =>
        new(
            "Vom Obstgarten ans Lagerfeuer",
            "Heute wird es langsam wärmer.",
            [
                .. bottles.Select(bottle => new SuggestedDram(
                    bottle.Id,
                    Smoke.None,
                    Richness.Medium,
                    $"Eine Geschichte zu {bottle.Name}.",
                    "Was riecht ihr?",
                    "Was schmeckt ihr?",
                    "Was bleibt?"
                )),
            ]
        );

    public void AnswersWith(Func<TastingQuestion, TastingSuggestion> suggestion) =>
        answer = question => Task.FromResult<Result<TastingSuggestion>>(suggestion(question));

    public void Fails() =>
        answer = _ => Task.FromResult<Result<TastingSuggestion>>(TastingsErrors.SuggestionFailed);

    public void Throws(Exception exception) =>
        answer = _ => Task.FromException<Result<TastingSuggestion>>(exception);

    public void AnswersWhen(Task released)
    {
        var before = answer;
        answer = async question =>
        {
            await released;
            return await before(question);
        };
    }

    public Task AskedTimes(int count)
    {
        lock (asked)
        {
            if (asked.Count >= count)
            {
                return Task.CompletedTask;
            }

            var reached = new TaskCompletionSource(
                TaskCreationOptions.RunContinuationsAsynchronously
            );
            awaited.Add((count, reached));
            return reached.Task;
        }
    }

    public void Reset()
    {
        lock (asked)
        {
            asked.Clear();
            awaited.Clear();
        }

        answer = Answering;
    }

    Task<Result<TastingSuggestion>> ITastingAdvisor.Suggest(
        IReadOnlyList<BottleOnOffer> offered,
        int count,
        string? wish,
        CancellationToken cancellationToken
    )
    {
        cancellationToken.ThrowIfCancellationRequested();
        var question = new TastingQuestion([.. offered], count, wish);
        var answered = answer(question);
        lock (asked)
        {
            asked.Add(question);
            foreach (var (_, reached) in awaited.Where(waiting => waiting.Count <= asked.Count))
            {
                reached.SetResult();
            }

            awaited.RemoveAll(waiting => waiting.Count <= asked.Count);
        }

        return answered;
    }

    private static Task<Result<TastingSuggestion>> Answering(TastingQuestion question) =>
        Task.FromResult<Result<TastingSuggestion>>(
            Pouring(
                question
                    .Offered.OrderBy(bottle => bottle.Name, StringComparer.Ordinal)
                    .Take(question.Count)
            )
        );
}
