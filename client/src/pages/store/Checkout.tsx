import { useState } from "react";
import { useLocation } from "wouter";
import { StoreLayout } from "@/components/layout/StoreLayout";
import { useCart } from "@/store/use-cart";
import { useCreateOrder } from "@/hooks/use-orders";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Separator } from "@/components/ui/separator";
import { ArrowLeft, Clock, MapPin, Truck } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";

const checkoutSchema = z.object({
  name: z.string().min(2, "Name is required"),
  email: z.string().email("Invalid email").optional().or(z.literal("")),
  phone: z.string().min(10, "Valid phone number is required"),
  address: z.string().optional(),
  postcode: z.string().optional(),
});

type CheckoutFormValues = z.infer<typeof checkoutSchema>;

export default function Checkout() {
  const [, setLocation] = useLocation();
  const { items, orderType, setOrderType, getSubtotal, getTotal, clearCart } = useCart();
  const createOrder = useCreateOrder();

  const form = useForm<CheckoutFormValues>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      address: "",
      postcode: "",
    },
  });

  if (items.length === 0) {
    setLocation("/");
    return null;
  }

  const onSubmit = (data: CheckoutFormValues) => {
    if (orderType === 'delivery' && (!data.address || !data.postcode)) {
      form.setError("address", { type: "manual", message: "Address is required for delivery" });
      form.setError("postcode", { type: "manual", message: "Postcode is required" });
      return;
    }

    createOrder.mutate({
      customer: {
        name: data.name,
        phone: data.phone,
        email: data.email || null,
        address: data.address || null,
        postcode: data.postcode || null,
      },
      orderType: orderType,
      items: items.map(item => ({
        menuItemId: item.menuItem.id,
        quantity: item.quantity,
        priceAtTime: item.menuItem.price,
      }))
    }, {
      onSuccess: (order) => {
        clearCart();
        setLocation(`/order/${order.id}`);
      }
    });
  };

  return (
    <StoreLayout>
      <div className="container mx-auto px-4 py-8 md:py-12 max-w-6xl">
        <Button 
          variant="ghost" 
          className="mb-8 pl-0 hover:bg-transparent hover:text-primary transition-colors"
          onClick={() => window.history.back()}
        >
          <ArrowLeft className="mr-2 h-4 w-4" /> Back to Menu
        </Button>

        <h1 className="text-3xl md:text-4xl font-display font-bold mb-8">Checkout</h1>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          {/* Form Section */}
          <div className="lg:col-span-7 space-y-10">
            <section>
              <h2 className="text-xl font-display font-bold mb-6">Delivery Method</h2>
              <RadioGroup 
                defaultValue={orderType} 
                onValueChange={(val) => setOrderType(val as 'pickup' | 'delivery')}
                className="grid grid-cols-1 sm:grid-cols-2 gap-4"
              >
                <div>
                  <RadioGroupItem value="pickup" id="pickup" className="peer sr-only" />
                  <Label 
                    htmlFor="pickup" 
                    className="flex flex-col items-center justify-between rounded-xl border-2 border-border bg-card p-4 hover:bg-secondary/50 peer-data-[state=checked]:border-primary peer-data-[state=checked]:bg-primary/5 cursor-pointer transition-all"
                  >
                    <Clock className="mb-3 h-6 w-6 text-primary" />
                    <span className="font-semibold text-lg">Pick Up</span>
                    <span className="text-sm text-muted-foreground mt-1">Free</span>
                  </Label>
                </div>
                <div>
                  <RadioGroupItem value="delivery" id="delivery" className="peer sr-only" />
                  <Label 
                    htmlFor="delivery" 
                    className="flex flex-col items-center justify-between rounded-xl border-2 border-border bg-card p-4 hover:bg-secondary/50 peer-data-[state=checked]:border-primary peer-data-[state=checked]:bg-primary/5 cursor-pointer transition-all"
                  >
                    <Truck className="mb-3 h-6 w-6 text-primary" />
                    <span className="font-semibold text-lg">Delivery</span>
                    <span className="text-sm text-muted-foreground mt-1">$5.00 Flat Rate</span>
                  </Label>
                </div>
              </RadioGroup>
            </section>

            <Separator />

            <section>
              <h2 className="text-xl font-display font-bold mb-6">Your Details</h2>
              <Form {...form}>
                <form id="checkout-form" onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    <FormField
                      control={form.control}
                      name="name"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Full Name *</FormLabel>
                          <FormControl>
                            <Input className="rounded-xl h-12 bg-background border-border/60 focus:border-primary/50 focus:ring-primary/20" placeholder="John Doe" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="phone"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Phone Number *</FormLabel>
                          <FormControl>
                            <Input className="rounded-xl h-12 bg-background border-border/60 focus:border-primary/50 focus:ring-primary/20" placeholder="(555) 123-4567" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  
                  <FormField
                    control={form.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Email Address (Optional)</FormLabel>
                        <FormControl>
                          <Input className="rounded-xl h-12 bg-background border-border/60 focus:border-primary/50 focus:ring-primary/20" type="email" placeholder="john@example.com" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {orderType === 'delivery' && (
                    <div className="space-y-6 animate-in fade-in slide-in-from-top-4 duration-300">
                      <FormField
                        control={form.control}
                        name="address"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Street Address *</FormLabel>
                            <FormControl>
                              <div className="relative">
                                <MapPin className="absolute left-3 top-3.5 h-5 w-5 text-muted-foreground" />
                                <Input className="rounded-xl h-12 pl-10 bg-background border-border/60 focus:border-primary/50 focus:ring-primary/20" placeholder="123 Main St, Apt 4B" {...field} />
                              </div>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="postcode"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Postcode *</FormLabel>
                            <FormControl>
                              <Input className="rounded-xl h-12 bg-background border-border/60 focus:border-primary/50 focus:ring-primary/20" placeholder="90210" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  )}
                </form>
              </Form>
            </section>
          </div>

          {/* Order Summary Section */}
          <div className="lg:col-span-5">
            <div className="bg-card border border-border/50 rounded-3xl p-6 md:p-8 shadow-xl shadow-black/5 sticky top-24">
              <h2 className="text-xl font-display font-bold mb-6">Order Summary</h2>
              
              <div className="space-y-4 mb-6">
                {items.map(item => (
                  <div key={item.menuItem.id} className="flex justify-between">
                    <div className="flex gap-2">
                      <span className="text-muted-foreground font-medium">{item.quantity}x</span>
                      <span className="font-medium">{item.menuItem.name}</span>
                    </div>
                    <span className="font-medium">${(Number(item.menuItem.price) * item.quantity).toFixed(2)}</span>
                  </div>
                ))}
              </div>

              <Separator className="my-6" />

              <div className="space-y-3">
                <div className="flex justify-between text-muted-foreground">
                  <span>Subtotal</span>
                  <span>${getSubtotal().toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>Delivery Charge</span>
                  <span>{orderType === 'delivery' ? '$5.00' : 'Free'}</span>
                </div>
                <div className="flex justify-between text-xl font-bold pt-4 border-t border-border mt-4">
                  <span>Total</span>
                  <span className="text-primary">${getTotal().toFixed(2)}</span>
                </div>
              </div>

              <div className="mt-8 bg-secondary/50 rounded-xl p-4 text-sm text-muted-foreground text-center">
                Payment will be collected upon {orderType === 'delivery' ? 'delivery' : 'pickup'}.
              </div>

              <Button 
                type="submit" 
                form="checkout-form"
                disabled={createOrder.isPending}
                className="w-full h-14 mt-6 rounded-xl text-lg font-bold shadow-lg shadow-primary/20 hover:-translate-y-0.5 transition-all"
              >
                {createOrder.isPending ? "Placing Order..." : `Place Order • $${getTotal().toFixed(2)}`}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </StoreLayout>
  );
}
