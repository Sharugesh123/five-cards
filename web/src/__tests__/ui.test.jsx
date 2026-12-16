import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { Card, CardBack, SkinCtx } from "../components/ui";
import Legal from "../screens/Legal";
import Tutorial from "../screens/Tutorial";
import { RulesBody } from "../screens/Rules";
import { ITEMS, SKINS, THEMES, avatarOf } from "../catalog";

describe("cards", () => {
  it("renders a face and a skinned back", () => {
    const { container } = render(<SkinCtx.Provider value="skin-royal"><Card card={{ id: "Q♥", rank: "Q", suit: "♥", pts: 10 }} noAnim /><CardBack /></SkinCtx.Provider>);
    expect(container.textContent).toContain("Q");
    expect(container.innerHTML.toUpperCase()).toContain(SKINS["skin-royal"].back[0].toUpperCase());
  });
});

describe("legal pages", () => {
  it.each(["privacy", "terms", "guidelines"])("%s renders", (doc) => {
    render(<MemoryRouter initialEntries={[`/legal/${doc}`]}><Routes><Route path="/legal/:doc" element={<Legal />} /></Routes></MemoryRouter>);
    expect(screen.getByRole("heading", { level: 1 })).toBeTruthy();
  });
});

describe("tutorial", () => {
  it("walks through the steps and enforces the right clicks", () => {
    render(<MemoryRouter><Tutorial /></MemoryRouter>);
    const next = () => screen.getByRole("button", { name: /next|swap/i });
    fireEvent.click(next());                                   // step 0 → 1
    expect(next().disabled).toBe(true);                        // must pick the discard pile first
    fireEvent.click(screen.getByLabelText("Discard pile"));
    expect(next().disabled).toBe(false);
  });
});

describe("rules + catalog", () => {
  it("shows configured limits", () => { render(<RulesBody limit={123} penalty={45} turnSeconds={20} />); expect(screen.getByText(/123 points/)).toBeTruthy(); });
  it("has an avatar fallback and complete visual defs", () => {
    expect(avatarOf("zzz")).toBe("🙂");
    for (const t of Object.values(THEMES)) expect(t.vars).toHaveLength(4);
    expect(Object.keys(ITEMS).length).toBe(8);
  });
});
