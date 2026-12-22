import { simulateBeta } from "./beta";
self.onmessage = (
  event: MessageEvent<{ id: number; alpha: number; beta: number }>,
) => {
  const { id, alpha, beta } = event.data;
  try {
    self.postMessage({ id, result: simulateBeta(alpha, beta) });
  } catch {
    self.postMessage({ id, error: "Simulation unavailable" });
  }
};
