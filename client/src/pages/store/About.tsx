import { StoreLayout } from "@/components/layout/StoreLayout";
import { Separator } from "@/components/ui/separator";
import { Heart, Leaf, Flame, Users } from "lucide-react";

export default function About() {
  return (
    <StoreLayout>
      <div className="container mx-auto px-4 max-w-3xl py-16 md:py-24">
        <div className="flex items-center justify-center gap-3 mb-6">
          <div className="h-px w-10 bg-primary/50" />
          <span className="text-primary text-[11px] font-semibold uppercase tracking-[0.22em]">Our Story</span>
          <div className="h-px w-10 bg-primary/50" />
        </div>

        <h1 className="text-4xl md:text-5xl font-display font-semibold text-center mb-6" data-testid="heading-about">
          Walk In The Spice
        </h1>

        <p className="text-muted-foreground text-center text-lg leading-relaxed mb-12">
          Bringing the warmth of homemade Indian cooking to your table — fresh, flavourful, and made with love.
        </p>

        <Separator className="mb-12" />

        <div className="prose prose-neutral dark:prose-invert max-w-none space-y-8 text-foreground">
          <p className="text-lg leading-relaxed">
            Walk In The Spice was born from a simple belief: that great food shouldn't be complicated, and that the best
            meals are the ones made at home. We started as a family kitchen experiment — recipes handed down through
            generations, tweaked with love, and shared with neighbours who kept asking for more.
          </p>

          <p className="leading-relaxed text-muted-foreground">
            What began as weekend cooking soon turned into something bigger. Friends of friends started placing orders.
            Word spread about the dal that "tastes just like mum used to make" and the chicken curry that converted
            sceptics into devotees. We realised we weren't just cooking food — we were sharing a piece of home.
          </p>

          <p className="leading-relaxed text-muted-foreground">
            Every dish on our menu is cooked fresh on the day of pickup. We don't use preservatives, we don't cut
            corners, and we never compromise on quality. Our spices are sourced whole and ground in-house. Our produce
            is local wherever possible. And our recipes are the real deal — the ones we'd cook for our own families.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mt-14">
          {[
            {
              icon: <Flame className="h-5 w-5 text-amber-500" />,
              title: "Made Fresh Daily",
              desc: "Every meal is cooked on the day of your pickup — never batch-frozen, never reheated.",
            },
            {
              icon: <Leaf className="h-5 w-5 text-green-600" />,
              title: "Real Ingredients",
              desc: "Whole spices, fresh vegetables, and quality proteins. Nothing artificial, ever.",
            },
            {
              icon: <Heart className="h-5 w-5 text-primary" />,
              title: "Made With Love",
              desc: "These are family recipes, cooked by hand, with the same care we'd give our own home cooking.",
            },
            {
              icon: <Users className="h-5 w-5 text-primary" />,
              title: "Community First",
              desc: "We're a small, local operation and every order supports our family kitchen.",
            },
          ].map(({ icon, title, desc }) => (
            <div
              key={title}
              className="bg-card border border-border/60 rounded-2xl p-6 flex gap-4"
              data-testid={`card-value-${title.toLowerCase().replace(/\s+/g, "-")}`}
            >
              <div className="shrink-0 mt-0.5">{icon}</div>
              <div>
                <h3 className="font-display font-semibold text-base mb-1">{title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </StoreLayout>
  );
}
