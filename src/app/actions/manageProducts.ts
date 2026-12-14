"use server";

import { requireAdmin } from "../../lib/admin-auth";
import { db } from "../../lib/db";
import { transactionDb } from "../../lib/transaction-db";
import { orderItems, orders, productImages, productVariants, products } from "../../lib/schema";
import { and, asc, eq, ne, or, sql } from "drizzle-orm";
import { slugify } from "@/lib/slug";
import { revalidatePath, revalidateTag } from "next/cache";
import { koboToNairaDecimal, parseNairaToKobo } from "@/lib/money";
import { cleanColours } from "@/config/colours";

export async function updateProductStatus(
  productId: string,
  field: "isActive" | "featured",
  value: boolean,
) {
  await requireAdmin();
  await db
    .update(products)
    .set({ [field]: value, updatedAt: new Date() })
    .where(eq(products.id, productId));
  revalidateTag("products", "max");
  revalidatePath("/");
  revalidatePath("/sitemap.xml");
  return { success: true };
}

export async function deleteProduct(productId: string) {
  await requireAdmin();
  // Past orders keep a link to the product, so the database refuses to delete it.
  const [ordered] = await db.select({ id: orderItems.id }).from(orderItems).where(eq(orderItems.productId, productId)).limit(1);
  if (ordered) return { success: false, message: "This product has orders, so it can't be deleted. Turn off \u201cActive\u201d to hide it from the shop instead." };
  await db.delete(products).where(eq(products.id, productId));
  revalidateTag("products", "max");
  revalidatePath("/");
  revalidatePath("/sitemap.xml");
  return { success: true };
}

/** Shows photo changes on the storefront straight away instead of after the cache expires. */
async function refreshProductPhotos(productId: string) {
  const [product] = await db.select({ slug: products.slug }).from(products).where(eq(products.id, productId)).limit(1);
  revalidateTag("products", "max");
  revalidatePath("/");
  revalidatePath("/shop");
  revalidatePath("/admin/product-media");
  revalidatePath(`/admin/product-list/${productId}`);
  if (product) revalidatePath(`/product/${product.slug}`);
}

const isImageUrl = (url: string) => /^https:\/\/res\.cloudinary\.com\//.test(url) && url.length <= 500;

export async function deleteProductImage(imageId: number) {
  await requireAdmin();
  const [removed] = await db.delete(productImages).where(eq(productImages.id, imageId)).returning({ productId: productImages.productId });
  if (!removed) return { success: true };
  // Close the gap so the remaining photos stay numbered 0, 1, 2...
  const rest = await db.select({ id: productImages.id }).from(productImages).where(eq(productImages.productId, removed.productId)).orderBy(asc(productImages.displayOrder), asc(productImages.id));
  await Promise.all(rest.map((image, displayOrder) => db.update(productImages).set({ displayOrder }).where(eq(productImages.id, image.id))));
  await refreshProductPhotos(removed.productId);
  return { success: true };
}

/** Swap one photo for a new upload, keeping its place in the gallery. */
export async function replaceProductImage(imageId: number, imageUrl: string) {
  await requireAdmin();
  if (!isImageUrl(imageUrl)) return { success: false, message: "That image could not be used." };
  const [updated] = await db.update(productImages).set({ imageUrl }).where(eq(productImages.id, imageId)).returning({ productId: productImages.productId });
  if (!updated) return { success: false, message: "That photo no longer exists. Refresh the page." };
  await refreshProductPhotos(updated.productId);
  return { success: true };
}

/** Save a new photo order. The first photo is the main one on cards and the product page. */
export async function reorderProductImages(productId: string, imageIds: number[]) {
  await requireAdmin();
  const current = await db.select({ id: productImages.id }).from(productImages).where(eq(productImages.productId, productId));
  const known = new Set(current.map((image) => image.id));
  if (imageIds.length !== current.length || !imageIds.every((id) => known.has(id))) {
    return { success: false, message: "The photos changed while you were editing. Refresh the page." };
  }
  await Promise.all(imageIds.map((id, displayOrder) => db.update(productImages).set({ displayOrder }).where(and(eq(productImages.id, id), eq(productImages.productId, productId)))));
  await refreshProductPhotos(productId);
  return { success: true };
}

export async function updateProduct(
  productId: string,
  values: {
    productName: string;
    description?: string;
    price: string;
    costPrice?: string;
    inventoryCount?: number;
    sku?: string;
    categoryId?: string;
    sizes?: string[];
    colours?: string[];
    materials?: string;
    careInstructions?: string;
    isActive: boolean;
    featured: boolean;
    unlimitedStock?: boolean;
    variants?: { id: string; size: string; sku: string; inventoryCount: number; isActive: boolean }[];
  },
) {
  await requireAdmin();
  const name = values.productName.trim();
  let priceKobo: bigint;
  let costPriceKobo: bigint | null = null;
  try {
    priceKobo = parseNairaToKobo(values.price);
    if (values.costPrice) costPriceKobo = parseNairaToKobo(values.costPrice);
  } catch {
    return { success: false, message: "Enter prices with no more than two decimal places." };
  }
  if (name.length < 3 || priceKobo <= BigInt(0) || (values.inventoryCount ?? 0) < 0) {
    return { success: false, message: "Please enter valid product details." };
  }
  // The web address stays the same when a product is renamed, so links already shared on
  // Instagram or found on Google keep working. Two products still cannot share a name.
  const [current] = await db.select({ slug: products.slug }).from(products).where(eq(products.id, productId)).limit(1);
  if (!current) return { success: false, message: "This product no longer exists. Refresh the page." };
  const slug = current.slug;
  const [sameName] = await db
    .select({ id: products.id })
    .from(products)
    .where(and(ne(products.id, productId), or(eq(products.slug, slugify(name)), sql`lower(${products.productName}) = ${name.toLowerCase()}`)))
    .limit(1);
  if (sameName) return { success: false, message: "A product with this name already exists." };
  const unlimitedStock = values.unlimitedStock ?? true;
  // The HTTP driver (db) cannot run interactive transactions; this one uses WebSockets.
  try {
    await transactionDb.transaction(async (tx) => {
      const nextVariants = values.variants || [];
      if (nextVariants.length) {
        const sizes = new Set<string>();
        const skus = new Set<string>();
        for (const variant of nextVariants) {
          if (!variant.size.trim() || sizes.has(variant.size.trim().toLowerCase()) || skus.has(variant.sku.trim().toLowerCase()) || !Number.isInteger(variant.inventoryCount) || variant.inventoryCount < 0) throw new Error("Please enter valid, unique size inventory and SKU values.");
          sizes.add(variant.size.trim().toLowerCase());
          skus.add(variant.sku.trim().toLowerCase());
        }
        for (const variant of nextVariants) {
          if (!variant.id.startsWith("new-")) await tx.execute(sql`select id from product_variants where id = ${variant.id} for update`);
          // Unlimited pieces hold no stock, so a size can be switched off at any time.
          if (!unlimitedStock && !variant.isActive && !variant.id.startsWith("new-")) {
            const activeReservations = await tx.select({ id: orders.id }).from(orders).innerJoin(orderItems, eq(orderItems.orderId, orders.id)).where(and(eq(orderItems.variantId, variant.id), eq(orders.reservationStatus, "active"))).limit(1);
            if (activeReservations.length) throw new Error("This size has an active reservation and cannot be disabled yet.");
          }
          const existing = variant.id.startsWith("new-") ? [] : await tx.select({ id: productVariants.id }).from(productVariants).where(and(eq(productVariants.id, variant.id), eq(productVariants.productId, productId)));
          if (existing.length) {
            await tx.update(productVariants).set({ size: variant.size.trim(), sku: variant.sku.trim(), inventoryCount: variant.inventoryCount, isActive: variant.isActive, updatedAt: new Date() }).where(eq(productVariants.id, variant.id));
          } else {
            await tx.insert(productVariants).values({ productId, size: variant.size.trim(), sku: variant.sku.trim(), inventoryCount: variant.inventoryCount, isActive: variant.isActive });
          }
        }
        const variantInventoryTotal = nextVariants.reduce((total, variant) => total + variant.inventoryCount, 0);
        await tx.update(products).set({
        productName: name,
        description: values.description?.trim() || null,
        price: koboToNairaDecimal(priceKobo),
        costPrice: costPriceKobo === null ? null : koboToNairaDecimal(costPriceKobo),
        inventoryCount: variantInventoryTotal,
        sku: values.sku?.trim() || null,
        categoryId: values.categoryId || null,
        sizes: nextVariants.map((variant) => variant.size),
        colours: cleanColours(values.colours),
        materials: values.materials?.trim() || null,
        careInstructions: values.careInstructions?.trim() || null,
        isActive: values.isActive,
        featured: values.featured,
        unlimitedStock,
        updatedAt: new Date(),
          inventoryMigrationStatus: "migrated",
          inventoryReconciliationRequired: false,
        }).where(eq(products.id, productId));
      } else {
        await tx.update(products).set({
          productName: name,
          description: values.description?.trim() || null,
          price: koboToNairaDecimal(priceKobo),
          costPrice: costPriceKobo === null ? null : koboToNairaDecimal(costPriceKobo),
          inventoryCount: values.inventoryCount ?? 0,
          sku: values.sku?.trim() || null,
          categoryId: values.categoryId || null,
          sizes: values.sizes ?? [],
          colours: cleanColours(values.colours),
          materials: values.materials?.trim() || null,
          careInstructions: values.careInstructions?.trim() || null,
          isActive: values.isActive,
          featured: values.featured,
          unlimitedStock,
          updatedAt: new Date(),
        }).where(eq(products.id, productId));
      }
    });
  } catch (error) {
    // Return the reason instead of throwing: a thrown error only reaches the browser as React's
    // hidden "Minified React error #441" in production.
    const known = error instanceof Error && /size|SKU|reservation/i.test(error.message);
    if (!known) console.error("updateProduct failed", error);
    return { success: false, message: known ? (error as Error).message : "The product could not be saved. Please try again." };
  }
  revalidateTag("products", "max");
  revalidatePath("/");
  revalidatePath("/sitemap.xml");
  revalidatePath(`/product/${slug}`);
  return { success: true };
}

export async function addProductImages(productId: string, imageUrls: string[]) {
  await requireAdmin();
  const validUrls = imageUrls
    .filter((url) => /^https?:\/\//.test(url))
    .slice(0, 5);
  if (!validUrls.length)
    return { success: false, message: "No valid images supplied." };
  const current = await db
    .select({ displayOrder: productImages.displayOrder })
    .from(productImages)
    .where(eq(productImages.productId, productId));
  if (current.length + validUrls.length > 5)
    return { success: false, message: "A product can have up to five images." };
  await db
    .insert(productImages)
    .values(
      validUrls.map((imageUrl, index) => ({
        productId,
        imageUrl,
        altText: "",
        displayOrder: current.length + index,
      })),
    );
  await refreshProductPhotos(productId);
  return { success: true };
}
