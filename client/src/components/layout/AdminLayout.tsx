import { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { UtensilsCrossed, LayoutDashboard, Utensils, Users, LogOut } from "lucide-react";
import { cn } from "@/lib/utils";

const navItems = [
  { icon: LayoutDashboard, label: "Orders", href: "/admin/orders" },
  { icon: Utensils, label: "Menu", href: "/admin/menu" },
  { icon: Users, label: "Customers", href: "/admin/customers" },
];

export function AdminLayout({ children }: { children: ReactNode }) {
  const [location] = useLocation();

  return (
    <div className="min-h-screen bg-secondary/30 flex">
      {/* Sidebar */}
      <aside className="w-64 bg-card border-r border-border flex-shrink-0 hidden md:flex flex-col">
        <div className="p-6">
          <Link href="/" className="flex items-center gap-2 text-primary hover:opacity-80 transition-opacity">
            <UtensilsCrossed className="h-6 w-6" />
            <span className="font-display font-bold text-xl tracking-tight">Walk In The Spice</span>
          </Link>
        </div>
        
        <nav className="flex-1 px-4 space-y-2 mt-4">
          {navItems.map((item) => {
            const isActive = location.startsWith(item.href);
            return (
              <Link key={item.href} href={item.href} 
                className={cn(
                  "flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 font-medium",
                  isActive 
                    ? "bg-primary/10 text-primary shadow-sm" 
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                )}
              >
                <item.icon className={cn("h-5 w-5", isActive ? "text-primary" : "text-muted-foreground")} />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-border mt-auto space-y-1">
          <Link href="/" className="flex items-center gap-3 px-4 py-3 rounded-xl text-muted-foreground hover:bg-secondary hover:text-foreground transition-all duration-200 font-medium">
            <LogOut className="h-5 w-5" />
            View Store
          </Link>
          <button
            onClick={async () => {
              await fetch("/api/admin/logout", { method: "POST", credentials: "include" });
              window.location.href = "/admin/login";
            }}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-all duration-200 font-medium"
          >
            <LogOut className="h-5 w-5" />
            Log Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Mobile Header */}
        <header className="md:hidden bg-card border-b border-border h-16 flex items-center px-4 justify-between">
          <div className="flex items-center gap-2 text-primary">
            <UtensilsCrossed className="h-5 w-5" />
            <span className="font-display font-bold text-lg">Walk In The Spice</span>
          </div>
          {/* Simple mobile nav links just for basic access */}
          <nav className="flex gap-4 text-sm font-medium">
            {navItems.map(item => (
              <Link key={item.href} href={item.href} className={location.startsWith(item.href) ? "text-primary" : "text-muted-foreground"}>
                {item.label}
              </Link>
            ))}
          </nav>
        </header>

        <div className="flex-1 overflow-auto p-4 md:p-8">
          <div className="max-w-6xl mx-auto">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
