import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

// WHERE USED: App.jsx — wraps every protected <Route> element.
// HOW USED: shows a loading screen while the session resolves, redirects to
// /auth (with return location) when logged out, and sends users to their
// role's dashboard when the route's allowedRoles excludes their role.
const ProtectedRoute = ({ children, allowedRoles }) => {
  const { isAuthenticated, user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-ink text-lg">Loading...</div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/auth" state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    const redirectPath = getDashboardPath(user.role);
    return <Navigate to={redirectPath} replace />;
  }

  return children;
};

// WHERE USED: ProtectedRoute role-denial branch.
// HOW USED: maps each role to its home dashboard so wrong-role visitors land
// somewhere valid instead of a 403 page.
const getDashboardPath = (role) => {
  switch (role) {
    case 'CUSTOMER':
      return '/customer/dashboard';
    case 'ARTISAN':
      return '/artisan/dashboard';
    case 'ADMIN':
      return '/admin/dashboard';
    default:
      return '/';
  }
};

export default ProtectedRoute;
