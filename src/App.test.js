import { render, act } from "@testing-library/react";
import App from "./App";

// Smoke test: the whole app (splash -> home) renders without throwing.
test("App renders without crashing", async () => {
  jest.useFakeTimers();
  const { container } = render(<App />);
  await act(async () => { jest.advanceTimersByTime(8000); });
  expect(container.firstChild).not.toBeNull();
  jest.useRealTimers();
});
