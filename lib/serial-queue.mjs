export function createSerialQueue() {
  let queue = Promise.resolve();

  return function enqueue(operation) {
    const run = queue.then(operation);
    queue = run.catch(() => {});
    return run;
  };
}
