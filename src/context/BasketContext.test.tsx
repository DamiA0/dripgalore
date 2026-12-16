import { describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { BasketProvider, useBasket } from "./BasketContext";

const wrapper = ({ children }: { children: ReactNode }) => <BasketProvider>{children}</BasketProvider>;
const renderBasket = () => renderHook(() => useBasket(), { wrapper });

const tee = { productId: "1", colour: "black", size: "M" };

describe("BasketContext", () => {
  it("starts empty", () => {
    const { result } = renderBasket();
    expect(result.current.items).toEqual([]);
    expect(result.current.count).toBe(0);
  });

  it("merges the same product, colour and size into one line", () => {
    const { result } = renderBasket();
    act(() => result.current.add({ ...tee, qty: 1 }));
    act(() => result.current.add({ ...tee, qty: 2 }));
    expect(result.current.items).toEqual([{ ...tee, qty: 3 }]);
    expect(result.current.count).toBe(3);
  });

  it("keeps different sizes as separate lines", () => {
    const { result } = renderBasket();
    act(() => result.current.add({ ...tee, qty: 1 }));
    act(() => result.current.add({ ...tee, size: "L", qty: 1 }));
    expect(result.current.items).toHaveLength(2);
  });

  it("caps quantity at 10", () => {
    const { result } = renderBasket();
    act(() => result.current.add({ ...tee, qty: 8 }));
    act(() => result.current.add({ ...tee, qty: 8 }));
    expect(result.current.items[0].qty).toBe(10);
    act(() => result.current.setQty(tee, 50));
    expect(result.current.items[0].qty).toBe(10);
  });

  it("removes an item when its quantity is set to 0", () => {
    const { result } = renderBasket();
    act(() => result.current.add({ ...tee, qty: 2 }));
    act(() => result.current.setQty(tee, 0));
    expect(result.current.items).toEqual([]);
  });

  it("can remove one line and clear everything", () => {
    const { result } = renderBasket();
    act(() => result.current.add({ ...tee, qty: 1 }));
    act(() => result.current.add({ ...tee, size: "L", qty: 1 }));
    act(() => result.current.remove(tee));
    expect(result.current.items).toEqual([{ ...tee, size: "L", qty: 1 }]);
    act(() => result.current.clear());
    expect(result.current.items).toEqual([]);
  });

  it("saves to localStorage and loads it back next time", () => {
    const first = renderBasket();
    act(() => first.result.current.add({ ...tee, qty: 2 }));
    expect(JSON.parse(localStorage.getItem("dg-basket")!)).toEqual([{ ...tee, qty: 2 }]);
    first.unmount();

    const second = renderBasket();
    expect(second.result.current.items).toEqual([{ ...tee, qty: 2 }]);
  });

  it("starts empty instead of crashing if saved data is broken", () => {
    localStorage.setItem("dg-basket", "{not json");
    expect(renderBasket().result.current.items).toEqual([]);
  });

  it("throws a helpful error when used outside the provider", () => {
    expect(() => renderHook(() => useBasket())).toThrow("useBasket must be used inside <BasketProvider>");
  });
});
