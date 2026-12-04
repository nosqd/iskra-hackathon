import { create } from "zustand";
import { persist } from "zustand/middleware";

interface CartState {
  items: Record<string, number>;
  setQuantity: (productId: string, quantity: number) => void;
  clear: () => void;
}

export const useCart = create<CartState>()(
  persist(
    (set) => ({
      items: {},
      setQuantity: (productId, quantity) =>
        set((state) => {
          const items = { ...state.items };
          if (Number.isSafeInteger(quantity) && quantity > 0) items[productId] = quantity;
          else delete items[productId];
          return { items };
        }),
      clear: () => set({ items: {} }),
    }),
    { name: "store-cart", partialize: (state) => ({ items: state.items }) },
  ),
);
