import { StoreLayout } from "@/components/layout/StoreLayout";
import { useSettings } from "@/hooks/use-settings";
import { Skeleton } from "@/components/ui/skeleton";
import { MapPin, MessageCircle, Clock, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function Contact() {
  const { data: settings, isLoading } = useSettings();

  return (
    <StoreLayout>
      <div className="container mx-auto px-4 max-w-3xl py-16 md:py-24">
        <div className="flex items-center justify-center gap-3 mb-6">
          <div className="h-px w-10 bg-primary/50" />
          <span className="text-primary text-[11px] font-semibold uppercase tracking-[0.22em]">Get In Touch</span>
          <div className="h-px w-10 bg-primary/50" />
        </div>

        <h1 className="text-4xl md:text-5xl font-display font-semibold text-center mb-4" data-testid="heading-contact">
          Contact Us
        </h1>

        <p className="text-muted-foreground text-center text-lg leading-relaxed mb-14">
          Have a question about your order? Want to arrange something special? We'd love to hear from you.
        </p>

        <div className="space-y-6">
          {/* Pickup Address */}
          <div className="bg-card border border-border/60 rounded-2xl p-7 flex gap-5" data-testid="card-pickup-address">
            <div className="shrink-0 w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
              <MapPin className="h-5 w-5 text-primary" />
            </div>
            <div className="flex-1">
              <h2 className="font-display font-semibold text-lg mb-1">Pickup Address</h2>
              {isLoading ? (
                <Skeleton className="h-5 w-48" />
              ) : settings?.pickupAddress ? (
                <p className="text-muted-foreground leading-relaxed" data-testid="text-pickup-address">
                  {settings.pickupAddress}
                </p>
              ) : (
                <p className="text-muted-foreground">Contact us for pickup location details.</p>
              )}
            </div>
          </div>

          {/* Pickup Window */}
          {(isLoading || settings?.pickupWindowText) && (
            <div className="bg-card border border-border/60 rounded-2xl p-7 flex gap-5" data-testid="card-pickup-window">
              <div className="shrink-0 w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                <Clock className="h-5 w-5 text-primary" />
              </div>
              <div className="flex-1">
                <h2 className="font-display font-semibold text-lg mb-1">Pickup Hours</h2>
                {isLoading ? (
                  <Skeleton className="h-5 w-56" />
                ) : (
                  <p className="text-muted-foreground" data-testid="text-pickup-window">
                    {settings?.pickupWindowText}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* WhatsApp */}
          <div className="bg-card border border-border/60 rounded-2xl p-7 flex gap-5" data-testid="card-whatsapp">
            <div className="shrink-0 w-10 h-10 rounded-full bg-green-100 dark:bg-green-950/40 flex items-center justify-center">
              <MessageCircle className="h-5 w-5 text-green-600" />
            </div>
            <div className="flex-1">
              <h2 className="font-display font-semibold text-lg mb-1">WhatsApp</h2>
              <p className="text-muted-foreground mb-4">
                The fastest way to reach us is via WhatsApp. We reply quickly to all messages.
              </p>
              {isLoading ? (
                <Skeleton className="h-10 w-48" />
              ) : settings?.whatsappLink ? (
                <a href={settings.whatsappLink} target="_blank" rel="noopener noreferrer">
                  <Button
                    className="bg-green-600 hover:bg-green-700 text-white rounded-xl gap-2"
                    data-testid="button-whatsapp"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Message Us on WhatsApp
                    <ExternalLink className="h-3.5 w-3.5 opacity-70" />
                  </Button>
                </a>
              ) : (
                <p className="text-muted-foreground text-sm">WhatsApp link not available.</p>
              )}
            </div>
          </div>

          {/* General note */}
          <div className="bg-secondary/60 rounded-2xl p-6 text-center">
            <p className="text-sm text-muted-foreground leading-relaxed">
              We're a small home kitchen, so response times may vary. We'll always get back to you as soon as we can.
              For order changes or cancellations, please contact us as early as possible.
            </p>
          </div>
        </div>
      </div>
    </StoreLayout>
  );
}
