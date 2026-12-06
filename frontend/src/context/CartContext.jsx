import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { cartService } from '../services/cartService';
import { wishlistService } from '../services/wishlistService';
import { toast, errMsg } from '../components/Toast';

const CartContext = createContext(null);

// WHERE USED: any component that reads or mutates cart/wishlist (Header badge,
// Cart, Checkout, Wishlist, ProductDetail pages).
// HOW USED: pulls the CartProvider context and throws if mounted outside it.
export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used within a CartProvider');
  return context;
};

// HOW USED: reset value for cart state on logout or when no session exists.
const EMPTY_CART = { items: [], subtotal: 0, availableCount: 0, unavailableCount: 0 };

// WHERE USED: main.jsx — wraps App so all pages share one cart/wishlist store.
// HOW USED: loads cart + wishlist after login, exposes add/update/remove/clear,
// wishlist toggle/move helpers, and badge count as context value.
export const CartProvider = ({ children }) => {
  const { isAuthenticated, user, loading: authLoading } = useAuth();
  const [cart, setCart] = useState(EMPTY_CART);
  const [wishlist, setWishlist] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  // HOW USED: only customers and artisans get cart data (admins get 403 from API).
  const isShopper = isAuthenticated && user?.role !== 'ADMIN';

  // WHERE USED: runs when a shopper logs in or reload is requested.
  // HOW USED: fills cart + wishlist on login, clears both on logout, and
  // cancels stale responses when the dependency set changes.
  useEffect(() => {
    if (authLoading) return;
    if (!isShopper) {
      setCart(EMPTY_CART);
      setWishlist([]);
      setLoadError(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setLoadError(null);

    // QUERY: main — fetch the shopper's cart for the initial store load.

    // QUERY: fetch the shopper's wishlist items in the same pass.
    Promise.all([cartService.get(), wishlistService.get()])
      .then(([cartRes, wishRes]) => {
        if (cancelled) return;
        setCart(cartRes.data);
        setWishlist(wishRes.data.items || []);
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError(errMsg(err, 'Failed to load your cart'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => { cancelled = true; };
  }, [isShopper, authLoading, reloadKey]);

  // HOW USED: retry hook for pages when the initial cart load failed.
  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  // WHERE USED: ProductDetail/Cart "Add to cart" buttons.
  // HOW USED: posts the line item, replaces local cart, toasts result,
  // returns true on success / false on failure.
  const addToCart = async (productId, quantity = 1) => {
    try {
      // QUERY: main — add or merge one product line into the server cart.
      const res = await cartService.add(productId, quantity);
      setCart(res.data);
      toast.success('Added to cart');
      return true;
    } catch (err) {
      toast.error(errMsg(err, 'Could not add to cart'));
      return false;
    }
  };

  // WHERE USED: Cart page quantity stepper.
  // HOW USED: persists the new quantity and refreshes local cart state.
  const updateQuantity = async (productId, quantity) => {
    try {
      // QUERY: main — set line-item quantity on the server cart.
      const res = await cartService.updateQuantity(productId, quantity);
      setCart(res.data);
      return true;
    } catch (err) {
      toast.error(errMsg(err, 'Could not update quantity'));
      return false;
    }
  };

  // WHERE USED: Cart page remove button / item row.
  // HOW USED: deletes the line item and refreshes local cart state.
  const removeFromCart = async (productId) => {
    try {
      // QUERY: main — remove one product line from the server cart.
      const res = await cartService.remove(productId);
      setCart(res.data);
      toast.success('Removed from cart');
      return true;
    } catch (err) {
      toast.error(errMsg(err, 'Could not remove from cart'));
      return false;
    }
  };

  // WHERE USED: Cart page "clear cart" action.
  // HOW USED: empties the server cart and resets local state.
  const clearCart = async () => {
    try {
      // QUERY: main — empty every line of the server cart.
      const res = await cartService.clear();
      setCart(res.data);
      toast.success('Cart cleared');
      return true;
    } catch (err) {
      toast.error(errMsg(err, 'Could not clear cart'));
      return false;
    }
  };

  // WHERE USED: wishlist heart buttons on ProductDetail / Wishlist / products.
  // HOW USED: adds or removes the product depending on current membership,
  // then replaces local wishlist state.
  const toggleWishlist = async (productId) => {
    const inWishlist = isInWishlist(productId);
    try {
      // QUERY: main — remove the product when it is already wishlisted.

      // QUERY: add the product when it is not wishlisted yet.
      const res = inWishlist
        ? await wishlistService.remove(productId)
        : await wishlistService.add(productId);
      setWishlist(res.data.items || []);
      toast.success(inWishlist ? 'Removed from wishlist' : 'Added to wishlist');
      return true;
    } catch (err) {
      toast.error(errMsg(err, 'Could not update wishlist'));
      return false;
    }
  };

  // WHERE USED: Wishlist page "move to cart" action.
  // HOW USED: moves the product in one call and refreshes both stores.
  const moveToCart = async (productId) => {
    try {
      // QUERY: main — move a wishlisted product into the server cart.
      const res = await wishlistService.moveToCart(productId);
      setCart(res.data.cart);
      setWishlist(res.data.wishlist?.items || []);
      toast.success('Moved to cart');
      return true;
    } catch (err) {
      toast.error(errMsg(err, 'Could not move to cart'));
      return false;
    }
  };

  // HOW USED: membership test used by hearts and by toggleWishlist.
  const isInWishlist = (productId) =>
    wishlist.some((product) => String(product._id) === String(productId));

  // HOW USED: live header badge count = total units across cart lines.
  const cartCount = cart.items.reduce((sum, item) => sum + item.quantity, 0);

  // HOW USED: context payload — cart, badge count, server-computed subtotal,
  // load state and all mutation helpers.
  const value = {
    cart,
    cartCount,
    subtotal: cart.subtotal,
    loading,
    loadError,
    reload,
    addToCart,
    updateQuantity,
    removeFromCart,
    clearCart,
    wishlist,
    isInWishlist,
    toggleWishlist,
    moveToCart,
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
};
