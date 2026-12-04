import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../api/client.js';
import { useAuth } from './AuthContext.jsx';

const CartContext = createContext(null);
const EMPTY = { items: [], itemCount: 0, subtotalCents: 0, shippingCents: 0, totalCents: 0 };

// The cart is stored in the DATABASE (per user), not in the browser, so it
// follows you between devices. This context just mirrors the server's copy.
// Every mutation returns the full, recalculated cart from the server, so the
// UI never has to compute totals itself.
export function CartProvider({ children }) {
  const { user } = useAuth();
  const [cart, setCart] = useState(EMPTY);

  const refresh = useCallback(async () => {
    if (!user) return setCart(EMPTY);
    setCart(await api.get('/cart'));
  }, [user]);

  useEffect(() => {
    refresh().catch(() => setCart(EMPTY));
  }, [refresh]);

  const value = useMemo(
    () => ({
      cart,
      refresh,
      addItem: async (productId, quantity = 1) => setCart(await api.post('/cart/items', { productId, quantity })),
      updateItem: async (productId, quantity) => setCart(await api.patch(`/cart/items/${productId}`, { quantity })),
      removeItem: async (productId) => setCart(await api.del(`/cart/items/${productId}`)),
      reset: () => setCart(EMPTY),
    }),
    [cart, refresh],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useCart() {
  return useContext(CartContext);
}
