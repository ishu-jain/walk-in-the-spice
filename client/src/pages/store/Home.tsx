import { StoreLayout } from "@/components/layout/StoreLayout";
import { useMenuItems } from "@/hooks/use-menu-items";
import { useCart } from "@/store/use-cart";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export default function Home() {
  const { data: menuItems, isLoading } = useMenuItems();
  const { addItem } = useCart();

  const availableItems = menuItems?.filter(item => item.isAvailable) || [];

  return (
    <StoreLayout>
      {/* Hero Section */}
      <section className="relative pt-12 pb-20 md:pt-24 md:pb-32 overflow-hidden">
        <div className="absolute inset-0 z-0">
          {/* landing page hero appetizing modern food fresh salad or pasta */}
          <img 
            src="https://images.unsplash.com/photo-1490645935967-10de6ba17061?w=1920&h=800&fit=crop" 
            alt="Fresh healthy food" 
            className="w-full h-full object-cover object-center opacity-10"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-background/40 via-background/80 to-background"></div>
        </div>

        <div className="container relative z-10 mx-auto px-4 max-w-7xl text-center">
          <Badge className="mb-6 bg-primary/10 text-primary hover:bg-primary/20 border-primary/20 px-4 py-1.5 text-sm rounded-full">
            Ordering open until 3 PM today
          </Badge>
          <h1 className="text-5xl md:text-7xl font-display font-extrabold text-foreground mb-6 leading-tight max-w-4xl mx-auto">
            Fresh, delicious food. <br/>
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-amber-400">Ready for pickup or delivery.</span>
          </h1>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto mb-10">
            Our menu changes daily. Pick your favorites, place your order, and we'll take care of the rest.
          </p>
          <Button 
            size="lg" 
            className="rounded-full h-14 px-8 text-lg shadow-xl shadow-primary/20 hover:shadow-2xl hover:shadow-primary/30 transition-all hover:-translate-y-1"
            onClick={() => {
              document.getElementById('menu')?.scrollIntoView({ behavior: 'smooth' });
            }}
          >
            Explore Today's Menu
          </Button>
        </div>
      </section>

      {/* Menu Section */}
      <section id="menu" className="py-16 md:py-24 bg-background">
        <div className="container mx-auto px-4 max-w-7xl">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-4">
            <div>
              <h2 className="text-3xl md:text-4xl font-display font-bold">Today's Menu</h2>
              <p className="text-muted-foreground mt-2">Carefully crafted for you.</p>
            </div>
          </div>

          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {[1, 2, 3, 4, 5, 6].map(i => (
                <div key={i} className="bg-card rounded-3xl p-6 border border-border/50">
                  <Skeleton className="h-6 w-3/4 mb-4" />
                  <Skeleton className="h-4 w-full mb-2" />
                  <Skeleton className="h-4 w-2/3 mb-8" />
                  <div className="flex justify-between items-center mt-auto">
                    <Skeleton className="h-8 w-20" />
                    <Skeleton className="h-10 w-10 rounded-full" />
                  </div>
                </div>
              ))}
            </div>
          ) : availableItems.length === 0 ? (
            <div className="text-center py-24 bg-secondary/50 rounded-3xl border border-border/50">
              <h3 className="text-2xl font-display font-semibold mb-2">No items available</h3>
              <p className="text-muted-foreground">Please check back later.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {availableItems.map((item) => (
                <div 
                  key={item.id} 
                  className="bg-card rounded-3xl p-8 shadow-sm border border-border/50 hover:shadow-xl hover:border-primary/20 transition-all duration-300 flex flex-col group"
                >
                  <div className="flex-1">
                    <div className="flex justify-between items-start gap-4 mb-4">
                      <h3 className="text-xl font-display font-bold leading-tight group-hover:text-primary transition-colors">{item.name}</h3>
                      <span className="text-lg font-bold text-foreground bg-secondary px-3 py-1 rounded-full">
                        ${Number(item.price).toFixed(2)}
                      </span>
                    </div>
                    {item.description && (
                      <p className="text-muted-foreground line-clamp-3 mb-8">{item.description}</p>
                    )}
                  </div>
                  
                  <Button 
                    className="w-full rounded-xl h-12 bg-primary/10 text-primary hover:bg-primary hover:text-primary-foreground font-semibold shadow-none mt-auto transition-colors"
                    onClick={() => addItem(item)}
                  >
                    <Plus className="mr-2 h-5 w-5" /> Add to Order
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </StoreLayout>
  );
}
