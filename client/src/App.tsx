import { Switch, Route, Redirect, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useEffect, useState } from "react";
import NotFound from "@/pages/not-found";

// Store pages
import Home from "./pages/store/Home";
import Checkout from "./pages/store/Checkout";
import OrderSuccess from "./pages/store/OrderSuccess";
import OrderConfirmation from "./pages/store/OrderConfirmation";

// Admin pages
import AdminLogin from "./pages/admin/Login";
import AdminOrders from "./pages/admin/Orders";
import AdminMenu from "./pages/admin/Menu";
import AdminCustomers from "./pages/admin/Customers";

function useAdminAuth() {
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  useEffect(() => {
    fetch("/api/admin/me", { credentials: "include" })
      .then(r => r.json())
      .then(data => setAuthenticated(data.authenticated))
      .catch(() => setAuthenticated(false));
  }, []);
  return authenticated;
}

function ProtectedRoute({ component: Component }: { component: React.ComponentType }) {
  const auth = useAdminAuth();
  if (auth === null) return null; // still loading
  if (!auth) return <Redirect to="/admin/login" />;
  return <Component />;
}

function Router() {
  return (
    <Switch>
      {/* Storefront */}
      <Route path="/" component={Home} />
      <Route path="/checkout" component={Checkout} />
      <Route path="/order/success" component={OrderSuccess} />
      <Route path="/order/:id" component={OrderConfirmation} />

      {/* Admin auth */}
      <Route path="/admin/login" component={AdminLogin} />

      {/* Admin redirect */}
      <Route path="/admin">
        {() => <Redirect to="/admin/orders" />}
      </Route>

      {/* Protected admin routes */}
      <Route path="/admin/orders">
        {() => <ProtectedRoute component={AdminOrders} />}
      </Route>
      <Route path="/admin/menu">
        {() => <ProtectedRoute component={AdminMenu} />}
      </Route>
      <Route path="/admin/customers">
        {() => <ProtectedRoute component={AdminCustomers} />}
      </Route>

      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
