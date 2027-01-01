namespace AmberRow.Infrastructure.Tests.Testing;

using System.Net;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;

// Stands in for the Messages API behind the HttpClient. Each request takes the next answer.
public sealed class FakeMessagesApi
{
    private readonly Queue<Func<HttpResponseMessage>> answers = new();

    public IList<JsonElement> Requests { get; } = [];

    public static byte[] Events(params string[] events) =>
        Encoding.UTF8.GetBytes(
            string.Concat(
                events.Select(data =>
                {
                    using var parsed = JsonDocument.Parse(data);
                    var type = parsed.RootElement.GetProperty("type").GetString();
                    return $"event: {type}\ndata: {data}\n\n";
                })
            )
        );

    // A whole streamed message as the Messages API would send it.
    public static byte[] Message(string stopReason, string usage, params string[] blocks) =>
        Events([
            $$$"""{"type":"message_start","message":{"id":"msg","type":"message","role":"assistant","content":[],"stop_reason":null,"usage":{{{usage}}}}}""",
            .. blocks.SelectMany(
                (block, index) =>
                    new[]
                    {
                        $$$"""{"type":"content_block_start","index":{{{index}}},"content_block":{{{block}}}}""",
                        $$$"""{"type":"content_block_stop","index":{{{index}}}}""",
                    }
            ),
            $$$"""{"type":"message_delta","delta":{"stop_reason":"{{{stopReason}}}"},"usage":{}}""",
            """{"type":"message_stop"}""",
        ]);

    public void Streams(params byte[][] chunks) => Streams(Ending.Closed, chunks);

    public void Streams(Ending ending, params byte[][] chunks) =>
        answers.Enqueue(() =>
            new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = new StreamContent(new Chunks(chunks, ending)),
            }
        );

    public void Refuses(int status, TimeSpan? retryAfter = null) =>
        answers.Enqueue(() =>
        {
            var response = new HttpResponseMessage((HttpStatusCode)status)
            {
                Content = new StringContent(
                    """{"type":"error","error":{"type":"rate_limit_error","message":"Slow down"}}"""
                ),
            };
            if (retryAfter is { } wait)
            {
                response.Headers.RetryAfter = new RetryConditionHeaderValue(wait);
            }

            return response;
        });

    public async Task<HttpResponseMessage> Answer(
        HttpRequestMessage request,
        CancellationToken cancellationToken
    )
    {
        var content = request.Content
            ?? throw new InvalidOperationException("The request has no body.");
        var body = await content.ReadAsStringAsync(cancellationToken);
        using var parsed = JsonDocument.Parse(body);
        Requests.Add(parsed.RootElement.Clone());
        return answers.Dequeue()();
    }

    public enum Ending
    {
        Closed,
        Cut,
        Silent,
    }

    // Hands out one chunk per read, as a network does.
    private sealed class Chunks(byte[][] chunks, Ending ending) : Stream
    {
        private int next;
        private int read;

        public override bool CanRead => true;

        public override bool CanSeek => false;

        public override bool CanWrite => false;

        public override long Length => throw new NotSupportedException();

        public override long Position
        {
            get => throw new NotSupportedException();
            set => throw new NotSupportedException();
        }

        public override async ValueTask<int> ReadAsync(
            Memory<byte> buffer,
            CancellationToken cancellationToken = default
        )
        {
            if (next < chunks.Length)
            {
                var length = Math.Min(buffer.Length, chunks[next].Length - read);
                chunks[next].AsMemory(read, length).CopyTo(buffer);
                read += length;
                if (read == chunks[next].Length)
                {
                    next++;
                    read = 0;
                }

                return length;
            }

            if (ending == Ending.Cut)
            {
                throw new HttpIOException(HttpRequestError.ResponseEnded);
            }

            if (ending == Ending.Silent)
            {
                await Task.Delay(Timeout.InfiniteTimeSpan, cancellationToken);
            }

            return 0;
        }

        public override Task<int> ReadAsync(
            byte[] buffer,
            int offset,
            int count,
            CancellationToken cancellationToken
        ) => ReadAsync(buffer.AsMemory(offset, count), cancellationToken).AsTask();

        public override int Read(byte[] buffer, int offset, int count) =>
            throw new NotSupportedException();

        public override void Flush() { }

        public override long Seek(long offset, SeekOrigin origin) =>
            throw new NotSupportedException();

        public override void SetLength(long value) => throw new NotSupportedException();

        public override void Write(byte[] buffer, int offset, int count) =>
            throw new NotSupportedException();
    }
}
