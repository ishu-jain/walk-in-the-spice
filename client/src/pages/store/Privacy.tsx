import { StoreLayout } from "@/components/layout/StoreLayout";
import { Separator } from "@/components/ui/separator";

const sections = [
  {
    id: "information-collected",
    title: "Information We Collect",
    content: [
      "When you place an order we collect your name, mobile number, email address, delivery address (if applicable), and order details.",
      "We collect payment information through our secure payment provider (Stripe). We do not store your card number or full payment details on our systems.",
      "We may collect your IP address and basic browser information when you visit our website, for security and analytics purposes.",
      "If you contact us via WhatsApp or our contact form, we retain the content of that communication to assist you.",
    ],
  },
  {
    id: "how-we-use",
    title: "How We Use Your Information",
    content: [
      "We use your contact details to confirm your order, send a receipt, and notify you of any changes to your order.",
      "Your delivery address is used solely to fulfil delivery orders and is not shared with third parties beyond what is necessary for delivery.",
      "We do not use your personal information for marketing unless you have explicitly opted in.",
      "We may use aggregated, anonymised data to understand how our website and menu are used, in order to improve our service.",
    ],
  },
  {
    id: "sharing",
    title: "Sharing Your Information",
    content: [
      "We do not sell, rent, or trade your personal information to third parties.",
      "We share your information only with trusted service providers who assist us in operating our business, such as our payment processor (Stripe) and email delivery services. These providers are bound by their own privacy policies.",
      "We may disclose your information if required to do so by law or in response to a valid legal request.",
    ],
  },
  {
    id: "data-retention",
    title: "Data Retention",
    content: [
      "We retain your order information for as long as necessary to fulfil the order and comply with our legal and accounting obligations.",
      "If you would like your personal data removed from our records, please contact us and we will action your request within a reasonable timeframe, subject to any legal retention requirements.",
    ],
  },
  {
    id: "security",
    title: "Security",
    content: [
      "We take reasonable steps to protect your personal information from unauthorised access, loss, or misuse.",
      "Payment transactions are processed through Stripe, which is PCI-DSS compliant. We do not handle or store full card details.",
      "While we strive to protect your data, no method of transmission over the internet is completely secure. We cannot guarantee absolute security.",
    ],
  },
  {
    id: "cookies",
    title: "Cookies",
    content: [
      "Our website may use cookies or local storage to remember your cart contents and preferences during a browsing session.",
      "We do not use tracking cookies for advertising purposes.",
      "You can disable cookies in your browser settings, though this may affect some functionality of the site.",
    ],
  },
  {
    id: "your-rights",
    title: "Your Rights",
    content: [
      "You have the right to access the personal information we hold about you and to request corrections if it is inaccurate.",
      "You may request the deletion of your personal data, subject to any legal obligations we have to retain it.",
      "To exercise any of these rights, please contact us via WhatsApp or through our contact page.",
      "We aim to respond to all privacy-related requests within 30 days.",
    ],
  },
  {
    id: "contact",
    title: "Contact & Updates",
    content: [
      "If you have any questions or concerns about this privacy policy or how we handle your data, please contact us via the contact page or WhatsApp.",
      "This policy may be updated from time to time. The current version will always be available on this page.",
      "Walk In The Spice is a home-based food business operating in New South Wales, Australia, and handles personal information in accordance with the Australian Privacy Act 1988.",
    ],
  },
];

export default function Privacy() {
  return (
    <StoreLayout>
      <div className="container mx-auto px-4 max-w-3xl py-16 md:py-24">
        <div className="flex items-center justify-center gap-3 mb-6">
          <div className="h-px w-10 bg-primary/50" />
          <span className="text-primary text-[11px] font-semibold uppercase tracking-[0.22em]">Legal</span>
          <div className="h-px w-10 bg-primary/50" />
        </div>

        <h1 className="text-4xl md:text-5xl font-display font-semibold text-center mb-4" data-testid="heading-privacy">
          Privacy Policy
        </h1>

        <p className="text-muted-foreground text-center leading-relaxed mb-3">
          Last updated: March 2026
        </p>

        <p className="text-muted-foreground text-center text-base leading-relaxed mb-12">
          We respect your privacy and are committed to handling your personal information responsibly.
        </p>

        <Separator className="mb-12" />

        <div className="space-y-10">
          {sections.map((section) => (
            <section key={section.id} data-testid={`section-privacy-${section.id}`}>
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
          Questions about your privacy? Contact us via WhatsApp or use the{" "}
          <a href="/contact" className="text-primary hover:underline">Contact page</a>.
        </p>
      </div>
    </StoreLayout>
  );
}
