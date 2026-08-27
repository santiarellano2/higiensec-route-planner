import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AddressForm } from "@/components/AddressForm";

describe("AddressForm", () => {
  it("clears the input after a successful add", async () => {
    const onAdd = vi.fn().mockResolvedValue(null);
    render(<AddressForm onAdd={onAdd} disabled={false} />);
    const input = screen.getByLabelText("Address") as HTMLInputElement;
    await userEvent.type(input, "Río Sena 220");
    await userEvent.click(screen.getByRole("button"));
    expect(onAdd).toHaveBeenCalledWith("Río Sena 220");
    expect(input.value).toBe("");
  });

  it("shows the error string returned by onAdd and keeps the text", async () => {
    const onAdd = vi.fn().mockResolvedValue("Couldn't find that address");
    render(<AddressForm onAdd={onAdd} disabled={false} />);
    const input = screen.getByLabelText("Address") as HTMLInputElement;
    await userEvent.type(input, "asdfghjkl");
    await userEvent.click(screen.getByRole("button"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't find that address");
    expect(input.value).toBe("asdfghjkl");
  });

  it("does not call onAdd for blank input", async () => {
    const onAdd = vi.fn();
    render(<AddressForm onAdd={onAdd} disabled={false} />);
    await userEvent.click(screen.getByRole("button"));
    expect(onAdd).not.toHaveBeenCalled();
  });
});
