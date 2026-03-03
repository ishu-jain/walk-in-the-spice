import { ReactNode } from "react";
import { Link } from "wouter";
import { ShoppingBag, Minus, Plus, Trash2, ArrowRight, CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCart } from "@/store/use-cart";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger, SheetFooter } from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { formatDateLong } from "@/hooks/use-settings";
const logoSrc = "/wits-logo.png";

export function StoreLayout({ children }: { children: ReactNode }) {
  const { items, isOpen, setIsOpen, updateQuantity, removeItem, getSubtotal, selectedDate } = useCart();
  const totalItems = items.reduce((acc, item) => acc + item.quantity, 0);

  return (
    <div className="min-h-screen flex flex-col bg-background selection:bg-primary/20">
      <header className="sticky top-0 z-50 w-full bg-background/85 backdrop-blur-xl border-b border-border/50">
        <div className="container mx-auto px-4 h-[68px] flex items-center justify-between max-w-7xl">
          <Link href="/" className="flex items-center hover:opacity-75 transition-opacity">
            <img src={logoSrc} alt="Walk In The Spice" className="h-11 w-auto" />
          </Link>

          <div className="flex items-center gap-4">
            <Sheet open={isOpen} onOpenChange={setIsOpen}>
              <SheetTrigger asChild>
                <Button variant="outline" size="icon" className="relative rounded-full h-10 w-10 border-primary/20 bg-primary/5 text-primary hover:bg-primary hover:text-primary-foreground hover:border-primary transition-all shadow-sm">
                  <ShoppingBag className="h-4.5 w-4.5" />
                  {totalItems > 0 && (
                    <span className="absolute -top-1 -right-1 bg-primary text-primary-foreground text-[10px] font-bold h-5 w-5 flex items-center justify-center rounded-full shadow-sm">
                      {totalItems}
                    </span>
                  )}
                </Button>
              </SheetTrigger>
              <SheetContent className="w-full sm:max-w-md flex flex-col border-l-0 shadow-2xl">
                <SheetHeader className="px-1">
                  <SheetTitle className="font-display text-2xl">Your Order</SheetTitle>
                  {selectedDate && (
                    <div className="flex items-center gap-2 mt-1 text-sm text-primary font-medium">
                      <CalendarDays className="h-4 w-4 shrink-0" />
                      <span data-testid="cart-selected-date">{formatDateLong(selectedDate)}</span>
                    </div>
                  )}
                </SheetHeader>
                
                {items.length === 0 ? (
                  <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground space-y-4">
                    <ShoppingBag className="h-16 w-16 opacity-20" />
                    <p>Your cart is looking a little empty.</p>
                    <Button variant="outline" onClick={() => setIsOpen(false)} className="rounded-xl">
                      Browse Menu
                    </Button>
                  </div>
                ) : (
                  <>
                    <ScrollArea className="flex-1 -mx-6 px-6 mt-6">
                      <div className="space-y-6">
                        {items.map((item) => (
                          <div key={item.menuItem.id} className="flex gap-4 group">
                            <div className="flex-1 space-y-1">
                              <h4 className="font-semibold text-foreground">{item.menuItem.menuItemName}</h4>
                              <p className="text-primary font-medium">${Number(item.menuItem.priceToday).toFixed(2)}</p>
                            </div>
                            <div className="flex flex-col items-end gap-2">
                              <div className="flex items-center gap-2 bg-secondary rounded-lg p-1">
                                <Button 
                                  variant="ghost" 
                                  size="icon" 
                                  className="h-6 w-6 rounded-md hover:bg-background"
                                  onClick={() => updateQuantity(item.menuItem.id, item.quantity - 1)}
                                >
                                  <Minus className="h-3 w-3" />
                                </Button>
                                <span className="w-4 text-center text-sm font-medium">{item.quantity}</span>
                                <Button 
                                  variant="ghost" 
                                  size="icon" 
                                  className="h-6 w-6 rounded-md hover:bg-background"
                                  onClick={() => updateQuantity(item.menuItem.id, item.quantity + 1)}
                                >
                                  <Plus className="h-3 w-3" />
                                </Button>
                              </div>
                              <button 
                                onClick={() => removeItem(item.menuItem.id)}
                                className="text-xs text-muted-foreground hover:text-destructive flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity"
                              >
                                <Trash2 className="h-3 w-3" /> Remove
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </ScrollArea>
                    <div className="pt-6 space-y-4">
                      <Separator />
                      <div className="flex justify-between font-medium text-lg">
                        <span>Subtotal</span>
                        <span>${getSubtotal().toFixed(2)}</span>
                      </div>
                      <Link href="/checkout" onClick={() => setIsOpen(false)}>
                        <Button className="w-full rounded-xl h-14 text-lg font-semibold shadow-lg shadow-primary/25 hover:-translate-y-0.5 transition-all">
                          Checkout <ArrowRight className="ml-2 h-5 w-5" />
                        </Button>
                      </Link>
                    </div>
                  </>
                )}
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {children}
      </main>

      <footer className="border-t border-border/50 bg-card py-10 mt-8">
        <div className="container mx-auto px-4 max-w-7xl text-center">
          <img src={logoSrc} alt="Walk In The Spice" className="h-14 w-auto mx-auto mb-5 opacity-80" />
          <div className="flex items-center justify-center gap-3 mb-4">
            <div className="h-px w-8 bg-border" />
            <span className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground font-medium">Homemade · Fresh Daily</span>
            <div className="h-px w-8 bg-border" />
          </div>
          <p className="text-xs text-muted-foreground">&copy; {new Date().getFullYear()} Walk In The Spice. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
