import type { Metadata } from "next";
import { getAllProducts } from "@/lib/store-queries";
import { collapseColourways } from "@/config/colourways";
import SiteHeader from "@/components/store/site-header";
import SiteFooter from "@/components/store/site-footer";
import ShopGrid from "@/components/store/shop-grid";
import { pieceNumbers } from "@/components/store/catalog";
import { getProductFilms } from "@/lib/films-queries";
import { breadcrumbJsonLd, collectionJsonLd, jsonLd } from "@/lib/seo";

const ALL_DESCRIPTION = "Shop every CHNW piece: handmade denim skirts, dresses, two-piece sets, pants and faux leather bags, made to order in Lagos in UK sizes 4 to 20. Delivered across Nigeria.";

function categoryDescription(name: string) {
  return `Handmade ${name.toLowerCase()} by CHNW: reworked denim and faux leather pieces made to order in Lagos, in UK sizes 4 to 20. Delivered across Nigeria in 7 to 10 working days.`;
}

export const dynamic = "force-dynamic";

export async function generateMetadata({ searchParams }: { searchParams: Promise<{ category?: string }> }): Promise<Metadata> {
  const { category } = await searchParams;
  const match = category ? (await getAllProducts()).find((p) => p.category?.slug === category)?.category : undefined;
  if (!match) {
    return {
      title: "Shop all pieces",
      description: ALL_DESCRIPTION,
      alternates: { canonical: "/shop" },
    };
  }
  return {
    title: `Handmade ${match.name.toLowerCase()} in Nigeria`,
    description: categoryDescription(match.name),
    alternates: { canonical: `/shop?category=${category}` },
  };
}

export default async function ShopPage({ searchParams }: { searchParams: Promise<{ category?: string; q?: string }> }) {
  const [{ category, q }, products, productFilm] = await Promise.all([searchParams, getAllProducts(), getProductFilms()]);
  const numbers = Object.fromEntries(pieceNumbers(products));
  const known = new Set(products.map((p) => p.category?.slug));
  const featured = products.find((p) => p.slug === "the-gigi-pants");
  const feature = featured && productFilm[featured.slug] ? { ...productFilm[featured.slug], product: featured } : undefined;

  const activeCategory = category && known.has(category) ? products.find((p) => p.category?.slug === category)?.category : undefined;
  const listed = collapseColourways(activeCategory ? products.filter((p) => p.category?.slug === category) : products);
  const path = activeCategory ? `/shop?category=${category}` : "/shop";

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(collectionJsonLd({
        name: activeCategory ? `Handmade ${activeCategory.name.toLowerCase()}` : "Shop all pieces",
        description: activeCategory ? categoryDescription(activeCategory.name) : ALL_DESCRIPTION,
        path,
        products: listed,
      })) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbJsonLd([
        { name: "Home", path: "/" },
        { name: "Shop", path: "/shop" },
        ...(activeCategory ? [{ name: activeCategory.name, path }] : []),
      ])) }} />
      <SiteHeader />
      <main id="main" tabIndex={-1} className="min-h-screen bg-paper text-ink outline-none">
        <ShopGrid key={`${category || "all"}|${q || ""}`} initialQuery={(q || "").slice(0, 80)} products={collapseColourways(products)} numbers={numbers} initialCategory={category && known.has(category) ? category : "all"} feature={feature} />
      </main>
      <SiteFooter />
    </>
  );
}
