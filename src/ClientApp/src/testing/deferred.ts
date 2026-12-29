export function deferred<Answer>() {
  let resolve!: (answer: Answer) => void;
  const promise = new Promise<Answer>((settle) => {
    resolve = settle;
  });
  return { promise, resolve };
}
