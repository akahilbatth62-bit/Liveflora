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
  // Which user the current `cart` belongs to. Comparing it with the logged-in
  // user tells pages whether the cart has been loaded yet. Without this, a page
  // refresh on /checkout briefly sees an "empty" cart and redirects away.
  const [loadedFor, setLoadedFor] = useState(undefined);
  const userId = user?.id ?? null;

  const refresh = useCallback(async () => {
    setCart(userId ? await api.get('/cart') : EMPTY);
    setLoadedFor(userId);
  }, [userId]);

  useEffect(() => {
    refresh().catch(() => {
      setCart(EMPTY);
      setLoadedFor(userId); // stop showing a spinner even if loading failed
    });
  }, [refresh, userId]);

  const value = useMemo(
    () => ({
      cart,
      ready: loadedFor === userId,
      refresh,
      addItem: async (productId, quantity = 1) => setCart(await api.post('/cart/items', { productId, quantity })),
      updateItem: async (productId, quantity) => setCart(await api.patch(`/cart/items/${productId}`, { quantity })),
      removeItem: async (productId) => setCart(await api.del(`/cart/items/${productId}`)),
      reset: () => setCart(EMPTY),
    }),
    [cart, loadedFor, userId, refresh],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useCart() {
  return useContext(CartContext);
}
