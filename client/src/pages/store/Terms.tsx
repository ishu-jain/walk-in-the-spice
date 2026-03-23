import { StoreLayout } from "@/components/layout/StoreLayout";
import { Separator } from "@/components/ui/separator";

const sections = [
  {
    id: "ordering",
    title: "Ordering Policy",
    content: [
      "Orders must be placed before the daily cutoff time displayed on our website. Orders submitted after the cutoff will not be accepted for that day.",
      "By placing an order you confirm that the details you have provided are accurate and that you have read and agree to these terms.",
      "We reserve the right to refuse or cancel any order at our discretion, including in cases of suspected fraud or if an item becomes unavailable.",
      "Order confirmations are sent by email. If you do not receive a confirmation within a few minutes of ordering, please contact us via WhatsApp.",
      "Menu items are subject to availability. In the unlikely event that a confirmed item is unavailable, we will contact you to offer an alternative or a full refund for that item.",
    ],
  },
  {
    id: "payment",
    title: "Payment",
    content: [
      "Payment is collected at checkout by our secure payment provider. We do not store your card details.",
      "All prices are listed in Australian dollars (AUD) and include GST where applicable.",
      "We accept major credit and debit cards. Other payment methods may be available and will be listed at checkout.",
      "Your card will be charged at the time of order placement.",
    ],
  },
  {
    id: "pickup-delivery",
    title: "Pickup & Delivery",
    content: [
      "Our default fulfilment method is customer pickup from our listed address during the advertised pickup window.",
      "Delivery may be available in select areas and is subject to a minimum order value. Delivery fees and availability are shown at checkout.",
      "It is your responsibility to collect your order during the stated pickup window. We cannot guarantee the quality of food collected outside this time.",
      "If you are unable to collect your order, please contact us as early as possible. Uncollected orders may not be eligible for a refund.",
    ],
  },
  {
    id: "allergens",
    title: "Allergens & Dietary Information",
    content: [
      "Our food is prepared in a home kitchen that handles common allergens including gluten, dairy, eggs, nuts, sesame, and shellfish.",
      "While we take reasonable care, we cannot guarantee that any dish is free from traces of allergens.",
      "If you have a severe allergy or dietary requirement, please contact us via WhatsApp before placing an order so we can advise you accordingly.",
      "Dietary information (vegetarian, vegan, gluten-free, etc.) is provided as a guide only and is based on ingredients as supplied. Always check with us if you have concerns.",
      "Walk In The Spice accepts no liability for allergic reactions arising from undisclosed allergen sensitivities.",
    ],
  },
  {
    id: "cancellations",
    title: "Cancellations & Refunds",
    content: [
      "Cancellation requests must be made via WhatsApp as early as possible and no later than two hours before the daily cutoff time.",
      "Cancellations accepted before the cutoff will receive a full refund. Cancellations requested after food preparation has begun may not be eligible for a refund.",
      "Refunds are processed back to your original payment method and may take 5–10 business days to appear, depending on your bank.",
      "If your order arrives in an unsatisfactory condition, please contact us within two hours of pickup with a description and, where possible, a photo. We will work to resolve the issue promptly.",
      "We do not offer refunds for change of mind once food has been collected.",
    ],
  },
  {
    id: "general",
    title: "General",
    content: [
      "These terms are subject to change without notice. The version published on this page at the time of your order applies.",
      "Walk In The Spice is a home-based food business operating under applicable Australian food safety regulations.",
      "These terms are governed by the laws of New South Wales, Australia.",
      "By placing an order you agree to these terms in their entirety.",
    ],
  },
];

export default function Terms() {
  return (
    <StoreLayout>
      <div className="container mx-auto px-4 max-w-3xl py-16 md:py-24">
        <div className="flex items-center justify-center gap-3 mb-6">
          <div className="h-px w-10 bg-primary/50" />
          <span className="text-primary text-[11px] font-semibold uppercase tracking-[0.22em]">Legal</span>
          <div className="h-px w-10 bg-primary/50" />
        </div>

        <h1 className="text-4xl md:text-5xl font-display font-semibold text-center mb-4" data-testid="heading-terms">
          Terms &amp; Conditions
        </h1>

        <p className="text-muted-foreground text-center leading-relaxed mb-3">
          Last updated: March 2026
        </p>

        <p className="text-muted-foreground text-center text-base leading-relaxed mb-12">
          Please read these terms carefully before placing an order with Walk In The Spice.
        </p>

        <Separator className="mb-12" />

        <div className="space-y-10">
          {sections.map((section) => (
            <section key={section.id} data-testid={`section-terms-${section.id}`}>
              <h2 className="text-xl font-display font-semibold mb-4">{section.title}</h2>
              <ul className="space-y-3">
                {section.content.map((para, i) => (
                  <li key={i} className="flex gap-3 text-muted-foreground leading-relaxed text-[15px]">
                    <span className="shrink-0 mt-1 w-1.5 h-1.5 rounded-full bg-primary/50" />
                    <span>{para}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <Separator className="mt-12 mb-8" />

        <p className="text-xs text-muted-foreground text-center leading-relaxed">
          Questions about these terms? Contact us via WhatsApp or use the{" "}
          <a href="/contact" className="text-primary hover:underline">Contact page</a>.
        </p>
      </div>
    </StoreLayout>
  );
}
