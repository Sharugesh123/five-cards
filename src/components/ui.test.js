import { render } from "@testing-library/react";
import { Card, CardBack } from "./ui";
import { makeDeck } from "../game/deck";

describe("Card", () => {
  test("all 52 cards render", () => {
    makeDeck().forEach(card => {
      const { container, unmount } = render(<Card card={card} />);
      expect(container.textContent).toContain(card.rank);
      unmount();
    });
  });

  test("number cards 2–10 show exactly that many pips", () => {
    ["2", "3", "4", "5", "6", "7", "8", "9", "10"].forEach(rank => {
      const { container, unmount } = render(<Card card={{ id: "x", rank, suit: "♠" }} />);
      const pips = [...container.querySelectorAll("span")].filter(s => s.textContent === "♠");
      expect(pips).toHaveLength(Number(rank));
      unmount();
    });
  });

  test("face-down card shows the back, not the rank", () => {
    const { container } = render(<Card card={{ id: "x", rank: "K", suit: "♥" }} faceDown />);
    expect(container.textContent).not.toContain("K");
    expect(container.textContent).toContain("5");
  });

  test("CardBack renders", () => {
    const { container } = render(<CardBack />);
    expect(container.firstChild).not.toBeNull();
  });
});
