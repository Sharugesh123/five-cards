import { render, screen, fireEvent } from "@testing-library/react";
import { useState } from "react";
import PhoneTable from "./PhoneTable";
jest.mock("../audio/sfx", () => ({
  SFX: { isMuted: () => true, dealRound: () => {}, setMuted: () => {} },
}));
function Table({ send, ready = false }) {
  const [dialog, panel] = useState("");
  const card = { rank: "7", suit: "♥", pts: 7, id: "7-♥" };
  const v = {
    round: 1,
    players: ["Player", "Opponent"],
    active: ["Player", "Opponent"],
    turn: "Player",
    counts: { Player: 1, Opponent: 4 },
    scores: { Player: 0, Opponent: 0 },
    history: [],
    limit: 100,
    penalty: 50,
    stockCount: 40,
    wildCard: card,
    pileTop: card,
    hand: [card],
    remaining: 15,
  };
  return (
    <PhoneTable
      v={v}
      me="Player"
      mine
      drop={[]}
      dialog={dialog}
      panel={panel}
      ready={ready}
      send={send}
    />
  );
}
test("Show requires confirmation and accounts for a wild rank", () => {
  const send = jest.fn();
  render(<Table send={send} />);
  fireEvent.click(screen.getByText("Show"));
  expect(screen.getByText("Show 0 points?")).toBeInTheDocument();
  fireEvent.click(screen.getByText("Keep playing"));
  expect(send).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Show"));
  fireEvent.click(screen.getByText("Confirm show"));
  expect(send).toHaveBeenCalledWith("show");
});
test("Swap stays disabled until a source and at least one drop are selected", () => {
  const send = jest.fn();
  const { rerender } = render(<Table send={send} />);
  expect(screen.getByText(/Swap/)).toBeDisabled();
  rerender(<Table ready send={send} />);
  fireEvent.click(screen.getByText(/⇄/));
  expect(send).toHaveBeenCalledWith("swap");
});
