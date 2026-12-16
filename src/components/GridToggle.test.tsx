import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import GridToggle from "./GridToggle";

describe("GridToggle", () => {
  it("shows a button for 1, 2, 3 and 4 per row inside a labelled group", () => {
    render(<GridToggle value={3} onChange={() => {}} />);
    expect(screen.getByRole("group", { name: "Items per row" })).toBeInTheDocument();
    expect(screen.getAllByRole("button")).toHaveLength(4);
  });

  it("marks only the current choice as pressed", () => {
    render(<GridToggle value={3} onChange={() => {}} />);
    expect(screen.getByRole("button", { name: "3 per row" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "1 per row" })).toHaveAttribute("aria-pressed", "false");
  });

  it("calls onChange with the number that was clicked", async () => {
    const onChange = vi.fn();
    render(<GridToggle value={3} onChange={onChange} />);
    await userEvent.click(screen.getByRole("button", { name: "2 per row" }));
    expect(onChange).toHaveBeenCalledWith(2);
  });
});
