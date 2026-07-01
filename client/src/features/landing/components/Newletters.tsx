import { MailIcon } from "lucide-react";
import { useState } from "react";
import toast from "react-hot-toast";

export default function Newletters() {
  const [email, setEmail] = useState("");

  const handleSubscribe = (e: React.SubmitEvent) => {
    // handle subscription logic here
    e.preventDefault();
    setEmail("");
    // toast.loading("Subscribing...");

    toast.success(
      "You're subscribed! Check your inbox for the latest updates.",
    );

    // toast.error("❌ Something went wrong. Please try again.");
  };

  return (
    <section className="bg-white py-16 layout-x rounded-3xl mx-auto shadow-xs mt-32 mb-20">
      <div className="max-w-2xl mx-auto text-center">
        <div className="size-16 bg-white rounded-xl flex-center mx-auto mb-6 shadow">
          <MailIcon className="w-8 h-8 " strokeWidth={1.5} />
        </div>
        <h2 className="font-semibold text-3xl  mb-4">
          Subscribe to our newsletter
        </h2>
        <p className="text-base text-app-text-light mb-8">
          Get the latest updates on fresh groceries, special deals and exclusive
          offers delivered straight to your inbox.
        </p>

        <form
          className="flex items-center flex-col md:flex-row max-w-md mx-auto gap-3"
          onSubmit={handleSubscribe}
        >
          <input
            type="email"
            placeholder="Enter your email address"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="flex-1 px-5 py-3.5 rounded-xl border border-app-border focus:border-app-primary focus:ring bg-white text-sm transition-all"
          />
          <button className="px-8 py-3.5 bg-app-primary text-white font-semibold rounded-xl hover:bg-app-primary/80 transition-colors shadow-sm whitespace-nowrap active:scale-95">
            Subscribe
          </button>
        </form>
      </div>
    </section>
  );
}
