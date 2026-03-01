import { StoreLayout } from "@/components/layout/StoreLayout";
import { Button } from "@/components/ui/button";
import { Link, useParams } from "wouter";
import { CheckCircle2, FileText, ArrowRight } from "lucide-react";

export default function OrderConfirmation() {
  const params = useParams();
  const orderId = params.id;

  return (
    <StoreLayout>
      <div className="min-h-[60vh] flex flex-col items-center justify-center container mx-auto px-4 py-16">
        <div className="bg-card border border-border/50 rounded-3xl p-8 md:p-12 text-center max-w-xl w-full shadow-2xl shadow-black/5">
          <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <CheckCircle2 className="h-10 w-10 text-green-600" />
          </div>
          
          <h1 className="text-3xl md:text-4xl font-display font-bold mb-4">Order Confirmed!</h1>
          <p className="text-lg text-muted-foreground mb-8">
            Thank you for your order. We're getting it ready for you.
          </p>

          <div className="bg-secondary/50 rounded-2xl p-6 mb-8 flex items-center justify-center gap-3">
            <FileText className="text-muted-foreground h-6 w-6" />
            <span className="text-xl font-medium">Order #{orderId?.padStart(4, '0')}</span>
          </div>

          <p className="text-sm text-muted-foreground mb-10">
            Please keep this order number for your reference. Payment will be collected when you receive your food.
          </p>

          <Link href="/">
            <Button size="lg" className="rounded-xl h-14 px-8 font-semibold">
              Return to Menu <ArrowRight className="ml-2 h-5 w-5" />
            </Button>
          </Link>
        </div>
      </div>
    </StoreLayout>
  );
}
