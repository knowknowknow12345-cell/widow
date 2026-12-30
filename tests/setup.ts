import { afterEach } from 'vitest';

// Some files compute for a minute without a pause. Vitest's worker then never gets to read the answer of its main process and
// reports "Timeout calling onTaskUpdate" though every test passed. One turn of the event loop after each test is enough.
afterEach(() => new Promise<void>((done) => { setImmediate(done); }));
