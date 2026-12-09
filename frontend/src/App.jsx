import { Routes, Route } from 'react-router-dom';
import Header from './components/layout/Header';
import Footer from './components/layout/Footer';
import ProtectedRoute from './components/ProtectedRoute';
import Home from './pages/Home';
import Products from './pages/Products';
import ProductDetail from './pages/ProductDetail';
import Artisans from './pages/Artisans';
import ArtisanProfile from './pages/ArtisanProfile';
import Workshops from './pages/Workshops';
import WorkshopDetail from './pages/WorkshopDetail';
import MyBookings from './pages/MyBookings';
import Cart from './pages/Cart';
import Wishlist from './pages/Wishlist';
import Checkout from './pages/Checkout';
import Orders from './pages/Orders';
import OrderDetail from './pages/OrderDetail';
import GISearch from './pages/GISearch';
import About from './pages/About';
import Donate from './pages/Donate';
import Stories from './pages/Stories';
import StoryDetail from './pages/Stories/Detail';
import VerifyCertificate from './pages/VerifyCertificate';
import Auth from './pages/Auth';
import ForgotPassword from './pages/ForgotPassword';
import Admin from './pages/Admin';
import AdminUsers from './pages/Admin/Users';
import AdminOrders from './pages/Admin/Orders';
import AdminProducts from './pages/Admin/Products';
import AdminApplications from './pages/Admin/Applications';
import AdminWorkshops from './pages/Admin/Workshops';
import AdminDonations from './pages/Admin/Donations';
import AdminGITags from './pages/Admin/GITags';
import AdminGITagDetail from './pages/Admin/GITagDetail';
import AdminGITagEdit from './pages/Admin/GITagEdit';
import AdminStories from './pages/Admin/Stories';
import AdminReviews from './pages/Admin/Reviews';
import ToastHost from './components/Toast';
import Profile from './pages/Profile';
import CustomerDashboard from './pages/CustomerDashboard';
import ArtisanDashboard from './pages/ArtisanDashboard';
import ArtisanProducts from './pages/ArtisanProducts';
import ArtisanProductEdit from './pages/ArtisanProductEdit';
import ArtisanOrders from './pages/ArtisanOrders';
import ArtisanWorkshops from './pages/ArtisanWorkshops';
import ArtisanProfileEdit from './pages/ArtisanProfileEdit';
import BecomeArtisan from './pages/BecomeArtisan';

// WHERE USED: app entry — mounted by main.jsx inside the provider stack.
// HOW USED: renders Header + Footer + ToastHost around a Routes table; each
// path maps a browser URL to its page, and protected paths wrap the page in
// ProtectedRoute with the roles allowed to see it.
function App() {
  return (
    <div className="flex flex-col min-h-screen">
      <Header />
      <main className="flex-1">
        <Routes>
          {/* HOW USED: Home — public landing page. */}
          <Route path="/" element={<Home />} />
          {/* HOW USED: Products — public product catalogue with filters. */}
          <Route path="/products" element={<Products />} />
          {/* HOW USED: ProductDetail — public single-product page by :id. */}
          <Route path="/product/:id" element={<ProductDetail />} />
          {/* HOW USED: Artisans — public artisan directory. */}
          <Route path="/artisans" element={<Artisans />} />
          {/* HOW USED: ArtisanProfile — public single-artisan page by :id. */}
          <Route path="/artisan/:id" element={<ArtisanProfile />} />
          {/* HOW USED: Workshops — public workshop listing. */}
          <Route path="/workshops" element={<Workshops />} />
          {/* HOW USED: WorkshopDetail — public single-workshop page by :id. */}
          <Route path="/workshop/:id" element={<WorkshopDetail />} />
          {/* HOW USED: MyBookings — customer/artisan workshop bookings. */}
          <Route path="/my-bookings" element={
            <ProtectedRoute allowedRoles={['CUSTOMER', 'ARTISAN']}>
              <MyBookings />
            </ProtectedRoute>
          } />
          {/* HOW USED: Cart — customer/artisan shopping cart. */}
          <Route path="/cart" element={
            <ProtectedRoute allowedRoles={['CUSTOMER', 'ARTISAN']}>
              <Cart />
            </ProtectedRoute>
          } />
          {/* HOW USED: Wishlist — saved products list. */}
          <Route path="/wishlist" element={<Wishlist />} />
          {/* HOW USED: Checkout — address + payment place-order form. */}
          <Route path="/checkout" element={
            <ProtectedRoute allowedRoles={['CUSTOMER', 'ARTISAN']}>
              <Checkout />
            </ProtectedRoute>
          } />
          {/* HOW USED: Orders — customer order history list. */}
          <Route path="/orders" element={
            <ProtectedRoute allowedRoles={['CUSTOMER', 'ARTISAN']}>
              <Orders />
            </ProtectedRoute>
          } />
          {/* HOW USED: OrderDetail — single order page by :id. */}
          <Route path="/order/:id" element={
            <ProtectedRoute allowedRoles={['CUSTOMER', 'ARTISAN']}>
              <OrderDetail />
            </ProtectedRoute>
          } />
          {/* HOW USED: GISearch — GI tag search and browse. */}
          <Route path="/gi-search" element={<GISearch />} />
          {/* HOW USED: About — heritage/brand story page. */}
          <Route path="/about" element={<About />} />
          {/* HOW USED: Donate — donation page. */}
          <Route path="/donate" element={<Donate />} />
          {/* HOW USED: Stories — craft stories listing. */}
          <Route path="/stories" element={<Stories />} />
          {/* HOW USED: StoryDetail — single story page by :slug. */}
          <Route path="/stories/:slug" element={<StoryDetail />} />
          {/* HOW USED: VerifyCertificate — certificate lookup form. */}
          <Route path="/verify" element={<VerifyCertificate />} />
          {/* HOW USED: VerifyCertificate — auto-verify by :certificateNumber. */}
          <Route path="/verify/:certificateNumber" element={<VerifyCertificate />} />
          {/* HOW USED: Auth — login/register/Google sign-in. */}
          <Route path="/auth" element={<Auth />} />
          {/* HOW USED: ForgotPassword — password reset request. */}
          <Route path="/forgot-password" element={<ForgotPassword />} />

          {/* HOW USED: Admin — admin root, redirects to dashboard view. */}
          <Route path="/admin" element={
            <ProtectedRoute allowedRoles={['ADMIN']}>
              <Admin />
            </ProtectedRoute>
          } />
          {/* HOW USED: Admin — admin dashboard summary. */}
          <Route path="/admin/dashboard" element={
            <ProtectedRoute allowedRoles={['ADMIN']}><Admin /></ProtectedRoute>
          } />
          {/* HOW USED: AdminUsers — user management table. */}
          <Route path="/admin/users" element={
            <ProtectedRoute allowedRoles={['ADMIN']}><AdminUsers /></ProtectedRoute>
          } />
          {/* HOW USED: AdminOrders — all-orders management. */}
          <Route path="/admin/orders" element={
            <ProtectedRoute allowedRoles={['ADMIN']}><AdminOrders /></ProtectedRoute>
          } />
          {/* HOW USED: AdminProducts — product catalogue management. */}
          <Route path="/admin/products" element={
            <ProtectedRoute allowedRoles={['ADMIN']}><AdminProducts /></ProtectedRoute>
          } />
          {/* HOW USED: AdminApplications — artisan application review. */}
          <Route path="/admin/applications" element={
            <ProtectedRoute allowedRoles={['ADMIN']}><AdminApplications /></ProtectedRoute>
          } />
          {/* HOW USED: AdminApplications — artisans list reuses the applications page. */}
          <Route path="/admin/artisans" element={
            <ProtectedRoute allowedRoles={['ADMIN']}><AdminApplications /></ProtectedRoute>
          } />
          {/* HOW USED: AdminWorkshops — workshop management. */}
          <Route path="/admin/workshops" element={
            <ProtectedRoute allowedRoles={['ADMIN']}><AdminWorkshops /></ProtectedRoute>
          } />
          {/* HOW USED: AdminDonations — donation records. */}
          <Route path="/admin/donations" element={
            <ProtectedRoute allowedRoles={['ADMIN']}><AdminDonations /></ProtectedRoute>
          } />
          {/* HOW USED: AdminGITags — GI tag management. */}
          <Route path="/admin/gi-tags" element={
            <ProtectedRoute allowedRoles={['ADMIN']}><AdminGITags /></ProtectedRoute>
          } />
          {/* HOW USED: AdminGITagEdit — edit a GI tag from its details page. */}
          <Route path="/admin/gi-tags/:id/edit" element={
            <ProtectedRoute allowedRoles={['ADMIN']}><AdminGITagEdit /></ProtectedRoute>
          } />
          {/* HOW USED: AdminGITagDetail — view a GI tag from the admin list. */}
          <Route path="/admin/gi-tags/:id" element={
            <ProtectedRoute allowedRoles={['ADMIN']}><AdminGITagDetail /></ProtectedRoute>
          } />
          {/* HOW USED: AdminStories — craft story management. */}
          <Route path="/admin/stories" element={
            <ProtectedRoute allowedRoles={['ADMIN']}><AdminStories /></ProtectedRoute>
          } />
          {/* HOW USED: AdminReviews — review moderation. */}
          <Route path="/admin/reviews" element={
            <ProtectedRoute allowedRoles={['ADMIN']}><AdminReviews /></ProtectedRoute>
          } />

          {/* HOW USED: Profile — account settings for any logged-in role. */}
          <Route path="/profile" element={
            <ProtectedRoute allowedRoles={['CUSTOMER', 'ARTISAN', 'ADMIN']}>
              <Profile />
            </ProtectedRoute>
          } />

          {/* HOW USED: CustomerDashboard — customer home after sign-in. */}
          <Route path="/customer/dashboard" element={
            <ProtectedRoute allowedRoles={['CUSTOMER']}>
              <CustomerDashboard />
            </ProtectedRoute>
          } />

          {/* HOW USED: ArtisanDashboard — artisan home after sign-in. */}
          <Route path="/artisan/dashboard" element={
            <ProtectedRoute allowedRoles={['ARTISAN']}>
              <ArtisanDashboard />
            </ProtectedRoute>
          } />
          {/* HOW USED: ArtisanProducts — artisan's product list. */}
          <Route path="/artisan/products" element={
            <ProtectedRoute allowedRoles={['ARTISAN']}>
              <ArtisanProducts />
            </ProtectedRoute>
          } />
          {/* HOW USED: ArtisanProductEdit — create/edit one product by :id. */}
          <Route path="/artisan/products/:id/edit" element={
            <ProtectedRoute allowedRoles={['ARTISAN']}>
              <ArtisanProductEdit />
            </ProtectedRoute>
          } />
          {/* HOW USED: ArtisanOrders — orders for the artisan's products. */}
          <Route path="/artisan/orders" element={
            <ProtectedRoute allowedRoles={['ARTISAN']}>
              <ArtisanOrders />
            </ProtectedRoute>
          } />
          {/* HOW USED: ArtisanWorkshops — artisan's workshop management. */}
          <Route path="/artisan/workshops" element={
            <ProtectedRoute allowedRoles={['ARTISAN']}>
              <ArtisanWorkshops />
            </ProtectedRoute>
          } />
          {/* HOW USED: ArtisanProfileEdit — artisan public profile editor. */}
          <Route path="/artisan/profile" element={
            <ProtectedRoute allowedRoles={['ARTISAN']}>
              <ArtisanProfileEdit />
            </ProtectedRoute>
          } />

          {/* HOW USED: BecomeArtisan — customer artisan-application form. */}
          <Route path="/become-artisan" element={
            <ProtectedRoute allowedRoles={['CUSTOMER']}>
              <BecomeArtisan />
            </ProtectedRoute>
          } />
        </Routes>
      </main>
      <Footer />
      <ToastHost />
    </div>
  );
}

export default App;
