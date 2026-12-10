import PolicyPage from "../../components/store/policy-page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Privacy policy", description: "How CHNW collects, uses and protects your details when you shop for handmade clothing and bags on chnwng.com.", alternates: { canonical: "/privacy" } };

export default function PrivacyPage() {
  return <PolicyPage updated="10 December 2026" eyebrow="CHNW policies" title="Privacy" intro="This policy explains the information CHNW collects when you visit our store or place an order, and how we use it." sections={[
    { title: "Information we collect", paragraphs: ["When you place an order, we collect the information needed to fulfil it: your name, email address, phone number where supplied, delivery address, selected products, sizes, and order notes."] },
    { title: "How we use it", paragraphs: ["We use your information to process and fulfil orders, communicate about your order, provide support, maintain store records, and improve the store. We do not sell your personal information."] },
    { title: "Who receives it", paragraphs: ["We share only the information required to deliver an order with service providers involved in operating the store, such as delivery partners and payment providers when payment is enabled."] },
    { id: "cookies", title: "Cookies and visitor statistics", paragraphs: [
      "Cookies are small files a website stores on your device. CHNW uses two kinds.",
      "Some keep the store working: your bag, your sign-in and checkout. These are always on, because the store cannot work without them.",
      "With your permission, we also use Google Analytics to count visits and see which pages are popular, so we can improve the store. It tells us things like the page you visited and roughly where in the world you are, never your name or payment details. These cookies are only set after you tap Accept on the cookie notice. If you tap Decline, they are never set.",
      "You can change your mind at any time with Cookie settings at the bottom of every page.",
    ] },
    { title: "Keeping information", paragraphs: ["We keep order records for as long as reasonably necessary for customer service, accounting, legal obligations, and resolving issues. We protect access to customer records through staff permissions."] },
    { title: "Your choices", paragraphs: ["You may contact CHNW on Instagram (@chnw.ng) to ask about the personal information connected to your order, correct inaccurate information, or raise a privacy concern. We may need to verify your identity before acting on a request."] },
  ]} />;
}
