import { RECIPES, makeBus, scheduleBar, CHORDS } from "./recipes";

// A fake AudioContext that records what the recipes schedule.
function fakeCtx() {
  const calls = { sources: 0, badRamps: [] };
  const param = () => ({
    value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {},
    exponentialRampToValueAtTime(v) { if (!(v > 0)) calls.badRamps.push(v); },
  });
  const node = () => ({
    connect() {}, disconnect() {}, start() { calls.sources++; }, stop() {}, type: "", buffer: null,
    frequency: param(), gain: param(), Q: param(), detune: param(),
    threshold: param(), knee: param(), ratio: param(), attack: param(), release: param(),
  });
  return {
    sampleRate: 44100, currentTime: 0, destination: node(), calls,
    createBuffer: (ch, len) => ({ getChannelData: () => new Float32Array(len) }),
    createGain: node, createBiquadFilter: node, createBufferSource: node,
    createOscillator: node, createConvolver: node, createDynamicsCompressor: node,
  };
}

describe("sound recipes", () => {
  const expected = ["tap", "swap", "deal", "shuffle", "dealRound", "chat", "yourTurn", "timerWarn", "win", "gameWin", "fail", "eliminated"];

  test("every sound the game uses exists", () => {
    expected.forEach(n => expect(typeof RECIPES[n]).toBe("function"));
  });

  test.each(Object.keys(RECIPES))("%s schedules audio and never ramps to a non-positive value", name => {
    const ctx = fakeCtx();
    const bus = makeBus(ctx);
    expect(() => RECIPES[name](ctx, bus, 0.12, Math.random)).not.toThrow();
    expect(ctx.calls.sources).toBeGreaterThan(0);
    expect(ctx.calls.badRamps).toEqual([]);
  });

  test("music bars schedule a pad for every chord", () => {
    const ctx = fakeCtx();
    const dest = ctx.createGain();
    CHORDS.forEach((_, i) => expect(() => scheduleBar(ctx, dest, 0, i, Math.random)).not.toThrow());
    expect(ctx.calls.sources).toBeGreaterThan(CHORDS.length * 4);
  });
});
