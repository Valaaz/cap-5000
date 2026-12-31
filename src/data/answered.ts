// A network that is there but leads nowhere never answers: give up and say so.
const ANSWER_TIME = 10_000;

/** Rejects with an empty error when too slow; `late` gets the answer that comes after that. */
export const answered = <T,>(asked: Promise<T>, late: (value: T) => void = () => {}) =>
  new Promise<T>((resolve, reject) => {
    let gaveUp = false;
    const timer = setTimeout(() => { gaveUp = true; reject({}); }, ANSWER_TIME);
    asked.then(
      (value) => { clearTimeout(timer); if (gaveUp) late(value); else resolve(value); },
      (error) => { clearTimeout(timer); reject(error); },
    );
  });
