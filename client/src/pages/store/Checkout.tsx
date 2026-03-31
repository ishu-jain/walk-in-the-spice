import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { StoreLayout } from "@/components/layout/StoreLayout";
import { useCart, effectiveLineTotal } from "@/store/use-cart";
import { useCreateCheckoutSession } from "@/hooks/use-orders";
import { useSettings } from "@/hooks/use-settings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Separator } from "@/components/ui/separator";
import { ArrowLeft, Clock, Truck, AlertCircle, CheckCircle2, CreditCard, Flame } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { formatDateLong } from "@/hooks/use-settings";
import { AddressAutocomplete } from "@/components/ui/address-autocomplete";

const SPICE_LEVELS = [
  { value: "Mild", label: "Mild", emoji: "🌿", description: "Gentle warmth" },
  { value: "Medium", label: "Medium", emoji: "🌶️", description: "A little heat" },
  { value: "Hot", label: "Hot", emoji: "🔥", description: "Bring the fire" },
] as const;

const checkoutSchema = z.object({
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  email: z.string().email("Please enter a valid email address").min(1, "Email is required"),
  phone: z.string().refine((val) => {
    let cleaned = val.trim().replace(/[^\d+]/g, "");
    cleaned = cleaned.replace(/(?!^)\+/g, "");
    if (cleaned.startsWith("+61") && cleaned.length >= 11) return true;
    if (cleaned.startsWith("0061") && cleaned.length === 13) return true;
    if (cleaned.startsWith("0") && cleaned.length === 10) return true;
    if (cleaned.startsWith("61") && cleaned.length === 11) return true;
    if (/^\d{9}$/.test(cleaned)) return true;
    return false;
  }, "Please enter a valid Australian mobile number"),
  spiceLevel: z.enum(["Mild", "Medium", "Hot"], { required_error: "Please select a spice level" }),
  address: z.string().optional(),
  postcode: z.string().regex(/^\d{4}$/, "Please enter a valid 4-digit postcode").optional().or(z.literal("")),
  notes: z.string().optional(),
});

type CheckoutFormValues = z.infer<typeof checkoutSchema>;

export default function Checkout() {
  const [, setLocation] = useLocation();
  const { items, orderType, setOrderType, deliveryFee, setDeliveryFee, getSubtotal, getTotal, selectedDate } = useCart();
  const createCheckoutSession = useCreateCheckoutSession();
  const { data: settings } = useSettings();

  const [postcodeStatus, setPostcodeStatus] = useState<"idle" | "checking" | "valid" | "invalid">("idle");
  const [postcodeChecked, setPostcodeChecked] = useState("");
  const [deliverySuburb, setDeliverySuburb] = useState("");
  const [suburbCheckedKey, setSuburbCheckedKey] = useState("");

  const form = useForm<CheckoutFormValues>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: { firstName: "", lastName: "", email: "", phone: "", spiceLevel: undefined, address: "", postcode: "", notes: "" },
  });

  const watchedPostcode = form.watch("postcode");
  const subtotal = getSubtotal();
  const deliveryMinimum = settings?.deliveryMinimumSubtotal || 0;
  const belowDeliveryMinimum = orderType === "Delivery" && subtotal < deliveryMinimum;

  // Check postcode (+ suburb if known) via API
  useEffect(() => {
    if (orderType !== "Delivery" || !watchedPostcode || !/^\d{4}$/.test(watchedPostcode)) {
      setPostcodeStatus("idle");
      return;
    }
    const checkKey = `${watchedPostcode}:${deliverySuburb}`;
    if (checkKey === suburbCheckedKey) return;
    const timer = setTimeout(async () => {
      setPostcodeStatus("checking");
      try {
        const url = deliverySuburb
          ? `/api/delivery-zones/check/${encodeURIComponent(watchedPostcode)}?suburb=${encodeURIComponent(deliverySuburb)}`
          : `/api/delivery-zones/check/${encodeURIComponent(watchedPostcode)}`;
        const res = await fetch(url);
        const data = await res.json();
        if (data.available) {
          setDeliveryFee(data.fee);
          setPostcodeStatus("valid");
        } else {
          setDeliveryFee(0);
          setPostcodeStatus("invalid");
        }
        setPostcodeChecked(watchedPostcode);
        setSuburbCheckedKey(checkKey);
      } catch {
        setPostcodeStatus("idle");
      }
    }, 600);
    return () => clearTimeout(timer);
  }, [watchedPostcode, deliverySuburb, orderType]);

  useEffect(() => {
    setPostcodeStatus("idle");
    setPostcodeChecked("");
    setSuburbCheckedKey("");
    if (orderType === "Pickup") setDeliveryFee(0);
  }, [orderType]);

  if (items.length === 0) {
    setLocation("/");
    return null;
  }

  const orderForDate = selectedDate || new Date().toISOString().split("T")[0];

  const canSubmit = orderType === "Pickup"
    ? true
    : (postcodeStatus === "valid" && !belowDeliveryMinimum);

  const onSubmit = (data: CheckoutFormValues) => {
    if (orderType === "Delivery" && postcodeStatus !== "valid") {
      form.setError("postcode", { type: "manual", message: "Please enter a valid postcode in our delivery area" });
      return;
    }
    if (orderType === "Delivery" && !data.address) {
      form.setError("address", { type: "manual", message: "Address is required for delivery" });
      return;
    }

    createCheckoutSession.mutate(
      {
        customer: { firstName: data.firstName, lastName: data.lastName, mobileRaw: data.phone, email: data.email || undefined },
        orderForDate,
        orderType,
        deliveryPostcode: orderType === "Delivery" ? data.postcode : undefined,
        deliveryAddress: orderType === "Delivery" ? data.address : undefined,
        deliverySuburb: orderType === "Delivery" ? deliverySuburb : undefined,
        deliveryFee: orderType === "Delivery" ? deliveryFee : 0,
        spiceLevel: data.spiceLevel,
        notes: data.notes || undefined,
        items: items.map((item) => ({
          menuItemRecordId: item.menuItem.menuItemId ?? undefined,
          menuItemName: item.menuItem.menuItemName,
          quantity: item.quantity,
          priceEach: effectiveLineTotal(item) / item.quantity,
          sideChoice: item.sideChoice,
          // Fixed curries (no customer choice) are auto-included; chosen curries come from cart
          curryChoices: item.curryChoices ||
            (item.menuItem.curryOptions && !item.menuItem.curryChoiceCount
              ? item.menuItem.curryOptions
              : undefined),
          curryServingSize: item.menuItem.curryServingSize ?? 1,
        })),
        // Pre-split line items for Stripe so deal bundles never produce fractional cents.
        // Each deal is expanded into bundle line(s) + remainder — Stripe gets exact integer cents.
        stripeLineItems: items.flatMap((item) => {
          const { priceToday, dealQty, dealPrice, menuItemName } = item.menuItem;
          if (dealQty && dealPrice && item.quantity >= dealQty) {
            const bundles = Math.floor(item.quantity / dealQty);
            const remainder = item.quantity % dealQty;
            const lines: { menuItemName: string; quantity: number; priceEach: number }[] = [
              { menuItemName, quantity: bundles * dealQty, priceEach: Number(dealPrice) / dealQty },
            ];
            if (remainder > 0) {
              lines.push({ menuItemName, quantity: remainder, priceEach: Number(priceToday) });
            }
            return lines;
          }
          return [{ menuItemName: item.menuItem.menuItemName, quantity: item.quantity, priceEach: Number(priceToday) }];
        }),
      },
      {
        onSuccess: ({ url }) => {
          window.location.href = url;
        },
      }
    );
  };

  return (
    <StoreLayout>
      <div className="container mx-auto px-4 py-8 md:py-12 max-w-6xl">
        <Button variant="ghost" className="mb-8 pl-0 hover:bg-transparent hover:text-primary" onClick={() => window.history.back()}>
          <ArrowLeft className="mr-2 h-4 w-4" /> Back to Menu
        </Button>
        <h1 className="text-3xl md:text-4xl font-display font-bold mb-2">Checkout</h1>
        {selectedDate && (
          <p className="text-muted-foreground mb-8">
            Ordering for <strong>{formatDateLong(selectedDate)}</strong>
          </p>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-7 space-y-10">
            {/* Order type */}
            <section>
              <h2 className="text-xl font-display font-bold mb-6">How would you like your order?</h2>
              <RadioGroup
                value={orderType}
                onValueChange={(v) => setOrderType(v as "Pickup" | "Delivery")}
                className="grid grid-cols-2 gap-4"
              >
                {(["Pickup", "Delivery"] as const).map((type) => (
                  <div key={type}>
                    <RadioGroupItem value={type} id={type} className="peer sr-only" />
                    <Label
                      htmlFor={type}
                      className="flex flex-col items-center justify-center rounded-xl border-2 border-border bg-card p-5 peer-data-[state=checked]:border-primary peer-data-[state=checked]:bg-primary/5 cursor-pointer transition-all"
                    >
                      {type === "Pickup" ? <Clock className="mb-2 h-6 w-6 text-primary" /> : <Truck className="mb-2 h-6 w-6 text-primary" />}
                      <span className="font-semibold text-lg">{type}</span>
                      <span className="text-sm text-muted-foreground mt-1">
                        {type === "Pickup"
                          ? (settings?.pickupWindowText || "Free")
                          : `Min. $${deliveryMinimum.toFixed(2)} order`}
                      </span>
                    </Label>
                  </div>
                ))}
              </RadioGroup>

              {orderType === "Delivery" && belowDeliveryMinimum && (
                <div className="mt-3 flex items-center gap-2 text-sm text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl p-3">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  Delivery requires a minimum order of ${deliveryMinimum.toFixed(2)}.
                  Your subtotal is ${subtotal.toFixed(2)} — add ${(deliveryMinimum - subtotal).toFixed(2)} more.
                </div>
              )}
            </section>

            <Separator />

            <Form {...form}>
              <form id="checkout-form" onSubmit={form.handleSubmit(onSubmit)} className="space-y-10">
              {/* Spice Level */}
              <section>
                <h2 className="text-xl font-display font-bold mb-2">Spice Level</h2>
                <p className="text-sm text-muted-foreground mb-5">How much heat do you like?</p>
                <FormField
                  control={form.control}
                  name="spiceLevel"
                  render={({ field }) => (
                    <FormItem>
                      <FormControl>
                        <div className="grid grid-cols-3 gap-3" data-testid="spice-level-selector">
                          {SPICE_LEVELS.map(({ value, label, emoji, description }) => (
                            <button
                              key={value}
                              type="button"
                              data-testid={`button-spice-${value.toLowerCase()}`}
                              onClick={() => field.onChange(value)}
                              className={`flex flex-col items-center justify-center rounded-xl border-2 p-4 transition-all cursor-pointer ${
                                field.value === value
                                  ? "border-primary bg-primary/5"
                                  : "border-border bg-card hover:border-primary/40"
                              }`}
                            >
                              <span className="text-2xl mb-1">{emoji}</span>
                              <span className="font-semibold text-sm">{label}</span>
                              <span className="text-xs text-muted-foreground mt-0.5">{description}</span>
                            </button>
                          ))}
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </section>

              <Separator />

              {/* Details */}
              <section>
                <h2 className="text-xl font-display font-bold mb-6">Your Details</h2>
                <div className="space-y-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    <FormField control={form.control} name="firstName" render={({ field }) => (
                      <FormItem>
                        <FormLabel>First Name *</FormLabel>
                        <FormControl><Input data-testid="input-first-name" placeholder="Jane" className="rounded-xl h-12" {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                    <FormField control={form.control} name="lastName" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Last Name *</FormLabel>
                        <FormControl><Input data-testid="input-last-name" placeholder="Doe" className="rounded-xl h-12" {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                  </div>
                  <FormField control={form.control} name="phone" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Mobile Number *</FormLabel>
                      <FormControl><Input data-testid="input-phone" type="tel" inputMode="tel" placeholder="0412 345 678" className="rounded-xl h-12" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="email" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email *</FormLabel>
                      <FormControl><Input data-testid="input-email" type="email" placeholder="jane@example.com" className="rounded-xl h-12" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />

                  {orderType === "Delivery" && (
                    <div className="space-y-4 p-4 bg-secondary/30 rounded-2xl border border-border/50">
                      <FormField control={form.control} name="address" render={({ field }) => (
                        <FormItem>
                          <FormLabel>Street Address *</FormLabel>
                          <FormControl>
                            <AddressAutocomplete
                              data-testid="input-address"
                              value={field.value ?? ""}
                              onChange={field.onChange}
                              onPostcodeFound={(pc) => {
                                form.setValue("postcode", pc, { shouldValidate: true, shouldDirty: true });
                              }}
                              onSuburbFound={(suburb) => setDeliverySuburb(suburb)}
                            />
                          </FormControl>
                          <p className="text-xs text-muted-foreground">Start typing to search your address</p>
                          <FormMessage />
                        </FormItem>
                      )} />
                      <FormField control={form.control} name="postcode" render={({ field }) => (
                        <FormItem>
                          <FormLabel>Postcode *</FormLabel>
                          <FormControl>
                            <div className="relative">
                              <Input
                                data-testid="input-postcode"
                                placeholder="e.g. 2154"
                                className="rounded-xl h-12 pr-10"
                                {...field}
                                onChange={(e) => {
                                  field.onChange(e);
                                  setPostcodeStatus("idle");
                                  setPostcodeChecked("");
                                }}
                              />
                              {postcodeStatus === "valid" && <CheckCircle2 className="absolute right-3 top-3.5 h-5 w-5 text-green-500" />}
                              {postcodeStatus === "invalid" && <AlertCircle className="absolute right-3 top-3.5 h-5 w-5 text-destructive" />}
                            </div>
                          </FormControl>
                          {postcodeStatus === "checking" && <p className="text-xs text-muted-foreground">Checking postcode…</p>}
                          {postcodeStatus === "valid" && <p className="text-xs text-green-600">Delivery available — {deliveryFee === 0 ? "Free!" : `$${deliveryFee.toFixed(2)} fee`}</p>}
                          {postcodeStatus === "invalid" && <p className="text-xs text-destructive">Sorry, we don't deliver to this postcode yet.</p>}
                          <FormMessage />
                        </FormItem>
                      )} />
                    </div>
                  )}

                  <FormField control={form.control} name="notes" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Order Notes (Optional)</FormLabel>
                      <FormControl><Input data-testid="input-notes" placeholder="Allergies, special requests…" className="rounded-xl h-12" {...field} /></FormControl>
                    </FormItem>
                  )} />
                </div>
              </section>
              </form>
            </Form>
          </div>

          {/* Summary */}
          <div className="lg:col-span-5">
            <div className="bg-card border border-border/50 rounded-3xl p-6 md:p-8 shadow-xl sticky top-24">
              <h2 className="text-xl font-display font-bold mb-6">Order Summary</h2>
              <div className="space-y-3 mb-6">
                {items.map((item) => {
                  const displayCurries = item.curryChoices ||
                    (item.menuItem.curryOptions && !item.menuItem.curryChoiceCount
                      ? item.menuItem.curryOptions
                      : null);
                  return (
                    <div key={item.menuItem.id} className="flex justify-between items-start gap-2">
                      <div className="flex gap-2">
                        <span className="text-muted-foreground shrink-0">{item.quantity}×</span>
                        <div>
                          <span className="font-medium">{item.menuItem.menuItemName}</span>
                          {item.sideChoice && (
                            <span className="ml-1.5 text-xs text-primary/70 font-medium">
                              ({item.sideChoice === "Rotis" ? "Rotis 🫓" : "Rice 🍚"})
                            </span>
                          )}
                          {displayCurries && (
                            <p className="text-xs text-muted-foreground mt-0.5">{displayCurries.join(", ")}</p>
                          )}
                        </div>
                      </div>
                      <span className="font-medium shrink-0">${effectiveLineTotal(item).toFixed(2)}</span>
                    </div>
                  );
                })}
              </div>
              <Separator className="my-4" />
              <div className="space-y-2 text-sm">
                <div className="flex justify-between text-muted-foreground">
                  <span>Subtotal</span><span>${getSubtotal().toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>Delivery</span>
                  <span>
                    {orderType === "Delivery"
                      ? postcodeStatus === "valid" ? (deliveryFee === 0 ? "Free" : `$${deliveryFee.toFixed(2)}`) : "TBD"
                      : "Free (Pickup)"}
                  </span>
                </div>
                <div className="flex justify-between text-xl font-bold pt-3 border-t border-border">
                  <span>Total</span>
                  <span className="text-primary">${getTotal().toFixed(2)}</span>
                </div>
              </div>
              <Button
                type="submit"
                form="checkout-form"
                data-testid="button-pay"
                disabled={createCheckoutSession.isPending || !canSubmit}
                className="w-full h-14 mt-6 rounded-xl text-lg font-bold shadow-lg shadow-primary/20 gap-2"
              >
                <CreditCard className="h-5 w-5" />
                {createCheckoutSession.isPending ? "Redirecting to payment…" : `Pay $${getTotal().toFixed(2)} · Secure Checkout`}
              </Button>
              {orderType === "Delivery" && belowDeliveryMinimum && (
                <p className="text-xs text-center text-muted-foreground mt-2">
                  Add ${(deliveryMinimum - subtotal).toFixed(2)} more to your order to enable delivery.
                </p>
              )}
              <p className="text-xs text-center text-muted-foreground mt-3">
                Powered by Stripe · Your card details are never shared with us
              </p>
            </div>
          </div>
        </div>
      </div>
    </StoreLayout>
  );
}
