"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Minus, Plus, ShoppingBag } from "lucide-react";
import { createOrder } from "../../app/actions/createOrder";
import BrandLogo from "./brand-logo";
import { primaryProductAlt, primaryProductImage } from "./brand-assets";
import { useCart } from "./cart-context";
import { cloudinaryThumb, sizeLabel } from "./catalog";
import { formatStorePrice } from "./currency";
import { multiplyNairaDecimal } from "@/lib/money";

// Lets phones fill in the customer's saved details in one tap.
const AUTOFILL: Record<string, string> = { customerName: "name", customerEmail: "email", customerPhone: "tel", street: "street-address", city: "address-level2", state: "address-level1" };
// Digits with optional +, spaces, dashes, dots or brackets; at least 7 digits.
const PHONE_PATTERN = String.raw`\+?[\d\s\(\)\.\-]{7,30}`;

const fields = [
  ["customerName", "Full name", "text"],
  ["customerEmail", "Email address", "email"],
  ["customerPhone", "Phone number", "tel"],
  ["street", "Address", "text"],
  ["city", "City", "text"],
  ["state", "State / region", "text"],
  ["country", "Country", "select"],
] as const;

export default function CheckoutForm({ initialCustomer }: { initialCustomer?: { name?: string | null; email?: string | null; phone?: string | null; street?: string | null; city?: string | null; state?: string | null } }) {
  const { cart, cartTotal, updateQuantity } = useCart();
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());

  // Back from the payment page, the browser can restore this page as it was: button still busy and
  // the old checkout key, which would reopen the old payment even if the bag has changed. Start fresh.
  useEffect(() => {
    function restored(event: PageTransitionEvent) {
      if (!event.persisted) return;
      setPending(false);
      setIdempotencyKey(crypto.randomUUID());
    }
    window.addEventListener("pageshow", restored);
    return () => window.removeEventListener("pageshow", restored);
  }, []);

  async function submit(formData: FormData) {
    setPending(true);
    setMessage("");
    formData.set("items", JSON.stringify(cart.map((item) => ({
      productId: item.id,
      variantId: item.variantId,
      quantity: item.quantity,
      size: item.size,
      customizations: item.customizations,
    }))));
    formData.set("idempotencyKey", idempotencyKey);
    const result = await createOrder(formData);
    if (result.success) {
      window.location.assign(result.authorizationUrl);
    } else {
      setPending(false);
      setIdempotencyKey(crypto.randomUUID());
      setMessage(result.message);
    }
  }

  if (cart.length === 0) {
    return (
      <main className="min-h-screen bg-white px-5 py-5 text-[#111111] sm:px-10">
        <div className="mx-auto flex min-h-[calc(100dvh-40px)] max-w-[960px] flex-col border border-black">
          <header className="border-b border-black px-5 py-4 sm:px-8"><Link href="/" aria-label="CHNW home"><BrandLogo className="h-auto w-36 sm:w-44" /></Link></header>
          <div className="flex flex-1 flex-col items-center justify-center px-5 text-center">
            <ShoppingBag size={30} strokeWidth={1.5} />
            <p className="mt-7 text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--brand)]">Your checkout</p>
            <h1 className="mt-4 text-4xl font-medium tracking-[-0.05em] sm:text-6xl">Your bag is empty.</h1>
            <Link href="/" className="mt-9 bg-[var(--brand)] px-6 py-4 text-xs font-semibold uppercase tracking-[0.16em] text-white transition-colors hover:bg-black">Browse the collection</Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-white text-[#111111]">
      <header className="relative mx-auto flex max-w-[1440px] items-center justify-between border-b border-black px-5 py-4 lg:px-10">
        <Link href="/" className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.14em] sm:text-xs"><ArrowLeft size={16} strokeWidth={1.5} /> <span className="hidden sm:inline">Back to collection</span></Link>
        <Link href="/" className="absolute left-1/2 -translate-x-1/2 bg-white px-2" aria-label="CHNW home"><BrandLogo className="h-auto w-32 sm:w-44" /></Link>
        <span className="hidden text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--brand)] sm:inline">Secure checkout</span>
      </header>

      <div className="mx-auto grid max-w-[1440px] lg:grid-cols-[1fr_0.82fr]">
        <section className="border-b border-black px-5 py-10 sm:px-10 lg:border-b-0 lg:border-r lg:py-16">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--brand)]">Checkout</p>
          <h1 className="mt-4 text-4xl font-medium leading-[0.96] tracking-[-0.055em] sm:text-6xl">Where should we send your order?</h1>
          <form action={submit} className="mt-10 max-w-2xl">
            <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
            <h2 className="border-b border-black pb-4 text-[11px] font-semibold uppercase tracking-[0.16em]">Contact and delivery</h2>
            <div className="mt-6 grid gap-x-5 gap-y-6 sm:grid-cols-2">
              {fields.map(([name, label, type]) => (
                <label key={name} className={name === "street" ? "sm:col-span-2" : ""}>
                  <span className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.12em] text-black/65">{label}</span>
                  {name === "country" ? (
                    <select name="country" defaultValue="Nigeria" required className="w-full border border-black bg-white px-4 py-3 text-sm outline-none transition-colors focus:border-[var(--brand)] focus:ring-1 focus:ring-[var(--brand)]">
                      <option value="Nigeria">Nigeria</option>
                    </select>
                  ) : (
                    <input
                      name={name}
                      type={type}
                      required
                      autoComplete={AUTOFILL[name]}
                      {...(name === "customerPhone" ? { inputMode: "tel" as const, pattern: PHONE_PATTERN, title: "Enter a phone number, e.g. 0803 123 4567 or +234 803 123 4567" } : {})}
                      defaultValue={name === "customerName" ? initialCustomer?.name || "" : name === "customerEmail" ? initialCustomer?.email || "" : name === "customerPhone" ? initialCustomer?.phone || "" : initialCustomer?.[name as keyof typeof initialCustomer] || ""}
                      className="w-full border border-black bg-white px-4 py-3 text-sm outline-none transition-colors placeholder:text-black/35 focus:border-[var(--brand)] focus:ring-1 focus:ring-[var(--brand)]"
                    />
                  )}
                </label>
              ))}
            </div>
            {message && <p className="mt-6 border-l-4 border-[var(--brand)] bg-[var(--brand-tint)] px-4 py-3 text-sm text-black/75">{message}</p>}
            <button type="submit" disabled={pending} className="mt-10 w-full bg-[var(--brand)] py-4 text-xs font-semibold uppercase tracking-[0.18em] text-white transition-colors hover:bg-black disabled:cursor-not-allowed disabled:opacity-50">
              {pending ? "Opening secure payment..." : "Continue to secure payment"}
            </button>
          </form>
        </section>

        <aside className="bg-[var(--brand-tint)] px-5 py-10 sm:px-10 lg:py-16">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--brand)]">Order summary</p>
          <h2 className="mt-3 font-display text-3xl font-medium tracking-[-0.04em]">Your selected pieces</h2>
          <div className="mt-7 divide-y divide-black/15 border-y border-black">
            {cart.map((item) => (
              <div key={JSON.stringify([item.id, item.size || "", item.customizations || {}])} className="flex gap-4 py-5">
                <img src={cloudinaryThumb(item.images?.[0]?.imageUrl || primaryProductImage, 240)} decoding="async" alt={item.images?.[0]?.altText || item.productName || primaryProductAlt} className="h-28 w-24 bg-white object-cover" />
                <div className="flex flex-1 flex-col justify-between">
                  <div className="flex justify-between gap-2">
                    <div>
                      <p className="text-lg font-medium leading-tight">{item.productName}</p>
                      {item.customizations?.color && <p className="mt-1 text-xs text-black/60">Colour {item.customizations.color}</p>}
                      {item.size && <p className="mt-1 text-xs text-black/60">{sizeLabel(item.size)}</p>}
                      {item.customizations?.notes && <p className="mt-1 text-xs text-black/50">Note: {item.customizations.notes}</p>}
                    </div>
                    <span className="text-sm font-medium">{formatStorePrice(multiplyNairaDecimal(item.price, item.quantity))}</span>
                  </div>
                  <div className="mt-3 flex items-center border border-black bg-white w-fit">
                    <button type="button" onClick={() => updateQuantity(item.id, -1, item.size, item.customizations)} className="grid size-8 place-items-center transition-colors hover:bg-black hover:text-white" aria-label={`Remove one ${item.productName}`}><Minus size={14} strokeWidth={1.5} /></button>
                    <span className="grid size-8 place-items-center border-x border-black text-xs">{item.quantity}</span>
                    <button type="button" onClick={() => updateQuantity(item.id, 1, item.size, item.customizations)} className="grid size-8 place-items-center transition-colors hover:bg-black hover:text-white" aria-label={`Add one ${item.productName}`}><Plus size={14} strokeWidth={1.5} /></button>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-6 flex justify-between border-b border-black pb-5 text-2xl font-medium tracking-[-0.04em]"><span>Total</span><span>{formatStorePrice(cartTotal)}</span></div>
          <p className="mt-5 max-w-sm text-xs leading-5 text-black/60">Nigeria delivery is available now. Delivery is paid by the customer and takes approximately 7–10 working days after your order is confirmed.</p>
        </aside>
      </div>
    </main>
  );
}


