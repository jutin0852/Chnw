import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Suspense } from "react";
import ProductDetail from "../../../components/store/product-detail";
import ProductCard from "../../../components/store/product-card";
import { collapseColourways, liveOptionGroup } from "@/config/colourways";
import SiteHeader from "../../../components/store/site-header";
import SiteFooter from "../../../components/store/site-footer";
import { pieceNumbers } from "../../../components/store/catalog";
import { getAllProducts, getProductBySlug } from "../../../lib/store-queries";
import { getProductFilms } from "@/lib/films-queries";
import { getSiteUrl } from "@/lib/site-url";
import { breadcrumbJsonLd, jsonLd, metaDescription, productJsonLd, productShareImage } from "@/lib/seo";
import { formatStorePrice } from "@/components/store/currency";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return { title: "Product unavailable", robots: { index: false, follow: false } };
  const price = formatStorePrice(product.price);
  const summary = product.description?.replace(/\s+/g, " ").trim() || `${product.productName}, made to order by CHNW in Nigeria.`;
  // Lead with the price so it shows in WhatsApp and Google snippets; whole words, within ~160 characters.
  const description = metaDescription(`${price}. ${summary} Handmade to order in Lagos, delivered across Nigeria.`);
  // "The Soni Dress | Handmade dresses | CHNW": the category word is what people search for. Kept under ~60 characters.
  const withCategory = product.category?.name ? `${product.productName} | Handmade ${product.category.name.toLowerCase()}` : product.productName;
  const title = withCategory.length + 7 <= 62 ? withCategory : product.productName;
  const image = product.images[0]?.imageUrl;
  const imageUrl = image ? productShareImage(new URL(image, getSiteUrl()).toString(), product.productName, product.price) : undefined;
  return {
    title,
    description,
    alternates: { canonical: `/product/${product.slug}` },
    openGraph: {
      type: "website",
      title: `${product.productName} | CHNW`,
      description,
      url: `/product/${product.slug}`,
      images: imageUrl ? [{ url: imageUrl, width: 1200, height: 630, alt: product.images[0]?.altText || product.productName }] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title: `${product.productName} | CHNW`,
      description,
      images: imageUrl ? [imageUrl] : undefined,
    },
  };
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [product, all, productFilm] = await Promise.all([getProductBySlug(slug), getAllProducts(), getProductFilms()]);

  if (!product) {
    notFound();
  }

  const numbers = pieceNumbers(all);
  // "Wear it with": pieces from other families first, so the suggestions make an outfit.
  const group = liveOptionGroup(product.slug, all.map((p) => p.slug));
  const siblings = new Set(group?.items.map((i) => i.slug));
  const others = collapseColourways(all.filter((p) => p.id !== product.id && !siblings.has(p.slug)));
  const related = [...others.filter((p) => p.category?.slug !== product.category?.slug), ...others.filter((p) => p.category?.slug === product.category?.slug)].slice(0, 4);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(productJsonLd(product)) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbJsonLd([
        { name: "Home", path: "/" },
        { name: "Shop", path: "/shop" },
        ...(product.category?.slug ? [{ name: product.category.name, path: `/shop?category=${product.category.slug}` }] : []),
        { name: product.productName, path: `/product/${product.slug}` },
      ])) }} />
      <SiteHeader />
      <main id="main" tabIndex={-1} className="min-h-screen bg-paper pb-24 text-ink outline-none lg:pb-0">
        <Suspense fallback={<div className="min-h-screen" />}>
          <ProductDetail product={product} number={numbers.get(product.id)} film={productFilm[product.slug]} group={group} />
        </Suspense>
        {related.length > 0 && (
          <section aria-labelledby="with-title" className="bg-mist">
            <div className="mx-auto max-w-[1500px] px-4 py-16 sm:px-8 lg:px-12 lg:py-24">
              <h2 id="with-title" data-split="lines" className="mb-8 font-display text-[38px] leading-none sm:text-[52px]">Wear it with</h2>
              <ul className="grid grid-cols-2 gap-x-3 gap-y-10 sm:gap-x-5 lg:grid-cols-4 lg:gap-x-6">
                {related.map((p, i) => (
                  <li key={p.id} data-reveal="up" data-delay={String(i * 0.06)}>
                    <ProductCard product={p} number={numbers.get(p.id)} />
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
