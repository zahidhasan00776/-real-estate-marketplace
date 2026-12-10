import React, { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import {
  BarChart3,
  BookmarkCheck,
  Building2,
  CheckSquare,
  Flag,
  Sparkles,
  Settings2,
  Heart,
  LayoutDashboard,
  MessageSquare,
  PlusCircle,
  UserCircle,
  Users,
} from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { NotificationProvider } from './context/NotificationContext';
import { GuestOnlyRoute, ProtectedRoute } from './components/auth/ProtectedRoute';
import { MainLayout } from './components/layout/MainLayout';
import { DashboardLayout } from './components/layout/DashboardLayout';

const lazyPage = (load, name) => lazy(() => load().then((module) => ({ default: module[name] })));

// Public pages
const HomePage = lazyPage(() => import('./pages/HomePage'), 'HomePage');
const BrowsePropertiesPage = lazyPage(() => import('./pages/BrowsePropertiesPage'), 'BrowsePropertiesPage');
const PropertyDetailsPage = lazyPage(() => import('./pages/PropertyDetailsPage'), 'PropertyDetailsPage');
const ExplorePage = lazyPage(() => import('./pages/ExplorePage'), 'ExplorePage');
const AboutPage = lazyPage(() => import('./pages/AboutPage'), 'AboutPage');
const ContactPage = lazyPage(() => import('./pages/ContactPage'), 'ContactPage');
const SystemStatusPage = lazyPage(() => import('./pages/SystemStatusPage'), 'SystemStatusPage');
const LoginPage = lazyPage(() => import('./pages/LoginPage'), 'LoginPage');
const RegisterPage = lazyPage(() => import('./pages/RegisterPage'), 'RegisterPage');
const ProfilePage = lazyPage(() => import('./pages/ProfilePage'), 'ProfilePage');
const NotFoundPage = lazyPage(() => import('./pages/NotFoundPage'), 'NotFoundPage');

// Buyer dashboard pages
const BuyerOverviewPage = lazyPage(() => import('./pages/buyer/BuyerOverviewPage'), 'BuyerOverviewPage');
const BuyerFavouritesPage = lazyPage(() => import('./pages/buyer/BuyerFavouritesPage'), 'BuyerFavouritesPage');
const BuyerSavedSearchesPage = lazyPage(() => import('./pages/buyer/BuyerSavedSearchesPage'), 'BuyerSavedSearchesPage');
const BuyerInquiriesPage = lazyPage(() => import('./pages/buyer/BuyerInquiriesPage'), 'BuyerInquiriesPage');

// Owner dashboard pages
const OwnerOverviewPage = lazyPage(() => import('./pages/owner/OwnerOverviewPage'), 'OwnerOverviewPage');
const OwnerAddPropertyPage = lazyPage(() => import('./pages/owner/OwnerAddPropertyPage'), 'OwnerAddPropertyPage');
const OwnerManageListingsPage = lazyPage(() => import('./pages/owner/OwnerManageListingsPage'), 'OwnerManageListingsPage');
const OwnerEditPropertyPage = lazyPage(() => import('./pages/owner/OwnerEditPropertyPage'), 'OwnerEditPropertyPage');
const OwnerInquiriesPage = lazyPage(() => import('./pages/owner/OwnerInquiriesPage'), 'OwnerInquiriesPage');

// Admin dashboard pages
const AdminOverviewPage = lazyPage(() => import('./pages/admin/AdminOverviewPage'), 'AdminOverviewPage');
const AdminUsersPage = lazyPage(() => import('./pages/AdminUsersPage'), 'AdminUsersPage');
const AdminPropertiesPage = lazyPage(() => import('./pages/admin/AdminPropertiesPage'), 'AdminPropertiesPage');
const AdminApprovalsPage = lazyPage(() => import('./pages/admin/AdminApprovalsPage'), 'AdminApprovalsPage');
const AdminFlaggedPage = lazyPage(() => import('./pages/admin/AdminFlaggedPage'), 'AdminFlaggedPage');
const AdminStatsPage = lazyPage(() => import('./pages/admin/AdminStatsPage'), 'AdminStatsPage');
const AdminAiReviewPage = lazyPage(() => import('./pages/admin/AdminAiReviewPage'), 'AdminAiReviewPage');
const AdminCatalogPage = lazyPage(() => import('./pages/admin/AdminCatalogPage'), 'AdminCatalogPage');

const BUYER_NAV = [
  { to: '/dashboard/buyer', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/dashboard/buyer/favourites', label: 'My Favourites', icon: Heart },
  { to: '/dashboard/buyer/saved-searches', label: 'Saved Searches', icon: BookmarkCheck },
  { to: '/dashboard/buyer/inquiries', label: 'My Inquiries', icon: MessageSquare },
  { to: '/dashboard/buyer/profile', label: 'Profile Settings', icon: UserCircle },
];

const OWNER_NAV = [
  { to: '/dashboard/owner', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/dashboard/owner/listings/new', label: 'Add Property', icon: PlusCircle },
  { to: '/dashboard/owner/listings', label: 'Manage Listings', icon: Building2, end: true },
  { to: '/dashboard/owner/inquiries', label: 'Received Inquiries', icon: MessageSquare },
  { to: '/dashboard/owner/profile', label: 'Profile Settings', icon: UserCircle },
];

const ADMIN_NAV = [
  { to: '/dashboard/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/dashboard/admin/users', label: 'User Management', icon: Users },
  { to: '/dashboard/admin/properties', label: 'Property Management', icon: Building2 },
  { to: '/dashboard/admin/approvals', label: 'Listing Approval', icon: CheckSquare },
  { to: '/dashboard/admin/flagged', label: 'Flagged Listings', icon: Flag },
  { to: '/dashboard/admin/ai-review', label: 'AI Review Queue', icon: Sparkles },
  { to: '/dashboard/admin/catalog', label: 'System Catalog', icon: Settings2 },
  { to: '/dashboard/admin/stats', label: 'System Statistics', icon: BarChart3 },
  { to: '/dashboard/admin/profile', label: 'Profile Settings', icon: UserCircle },
];

function DashboardRedirect() {
  const { user } = useAuth();
  if (user?.role === 'admin') return <Navigate to="/dashboard/admin" replace />;
  if (user?.role === 'owner') return <Navigate to="/dashboard/owner" replace />;
  return <Navigate to="/dashboard/buyer" replace />;
}

export function App() {
  return (
    <NotificationProvider>
      <AuthProvider>
        <BrowserRouter>
          <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-16 text-center text-sm text-slate-500" role="status">Loading page…</div>}>
          <Routes>
            <Route element={<MainLayout />}>
              {/* Public Routes */}
              <Route path="/" element={<HomePage />} />
              <Route path="/properties" element={<BrowsePropertiesPage />} />
              <Route path="/properties/:id" element={<PropertyDetailsPage />} />
              <Route path="/explore" element={<ExplorePage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="/status" element={<SystemStatusPage />} />

              <Route
                path="/login"
                element={
                  <GuestOnlyRoute>
                    <LoginPage />
                  </GuestOnlyRoute>
                }
              />
              <Route
                path="/register"
                element={
                  <GuestOnlyRoute>
                    <RegisterPage />
                  </GuestOnlyRoute>
                }
              />
              <Route
                path="/profile"
                element={
                  <ProtectedRoute>
                    <ProfilePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute>
                    <DashboardRedirect />
                  </ProtectedRoute>
                }
              />

              {/* Buyer / Renter Dashboard */}
              <Route
                path="/dashboard/buyer"
                element={
                  <ProtectedRoute allowedRoles={['buyer']}>
                    <DashboardLayout
                      title="Buyer Portal"
                      subtitle="Buyer / Renter"
                      navItems={BUYER_NAV}
                    />
                  </ProtectedRoute>
                }
              >
                <Route index element={<BuyerOverviewPage />} />
                <Route path="favourites" element={<BuyerFavouritesPage />} />
                <Route path="saved-searches" element={<BuyerSavedSearchesPage />} />
                <Route path="inquiries" element={<BuyerInquiriesPage />} />
                <Route path="profile" element={<ProfilePage />} />
              </Route>

              {/* Owner / Agent Dashboard */}
              <Route
                path="/dashboard/owner"
                element={
                  <ProtectedRoute allowedRoles={['owner', 'admin']}>
                    <DashboardLayout
                      title="Owner Studio"
                      subtitle="Owner / Agent"
                      navItems={OWNER_NAV}
                    />
                  </ProtectedRoute>
                }
              >
                <Route index element={<OwnerOverviewPage />} />
                <Route path="listings/new" element={<OwnerAddPropertyPage />} />
                <Route path="listings" element={<OwnerManageListingsPage />} />
                <Route path="listings/:id/edit" element={<OwnerEditPropertyPage />} />
                <Route path="inquiries" element={<OwnerInquiriesPage />} />
                <Route path="profile" element={<ProfilePage />} />
              </Route>

              {/* Admin Dashboard */}
              <Route
                path="/dashboard/admin"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <DashboardLayout
                      title="Admin Console"
                      subtitle="Administrator"
                      navItems={ADMIN_NAV}
                    />
                  </ProtectedRoute>
                }
              >
                <Route index element={<AdminOverviewPage />} />
                <Route path="users" element={<AdminUsersPage />} />
                <Route path="properties" element={<AdminPropertiesPage />} />
                <Route path="approvals" element={<AdminApprovalsPage />} />
                <Route path="flagged" element={<AdminFlaggedPage />} />
                <Route path="ai-review" element={<AdminAiReviewPage />} />
                <Route path="catalog" element={<AdminCatalogPage />} />
                <Route path="stats" element={<AdminStatsPage />} />
                <Route path="profile" element={<ProfilePage />} />
              </Route>

              {/* Fallback */}
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </NotificationProvider>
  );
}

export default App;
