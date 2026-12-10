import {
  IconDashboard,
  IconTriangleSquareCircle,
  IconUsers,
  IconShoppingCart,
  IconCirclePlus,
  IconPhoto,
  IconPackages,
  IconMessageStar,
  IconReceipt,
  IconMovie,
} from "@tabler/icons-react";

export const adminNav = {
  navMain: [
    {
      title: "Dashboard",
      url: "/admin",
      icon: IconDashboard,
    },
    {
      title: "Orders",
      url: "/admin/orders",
      icon: IconShoppingCart,
    },
    {
      title: "Invoices",
      url: "/admin/invoices",
      icon: IconReceipt,
    },
    {
      title: "Customers",
      url: "/admin/customers",
      icon: IconUsers,
    },
    {
      title: "Staff",
      url: "/admin/staff",
      icon: IconUsers,
    },
    {
      title: "Categories",
      url: "/admin/categories",
      icon: IconTriangleSquareCircle,
    },
  ],
  documents: [
    {
      name: "Add product",
      url: "/admin/add-product",
      icon: IconCirclePlus,
    },
    {
      name: "Media library",
      url: "/admin/product-media",
      icon: IconPhoto,
    },
    {
      name: "Films",
      url: "/admin/films",
      icon: IconMovie,
    },
    {
      name: "All products",
      url: "/admin/product-list",
      icon: IconPackages,
    },
    {
      name: "Catalogue review",
      url: "/admin/product-review",
      icon: IconMessageStar,
    },
  ],
};

/** A menu item is current on its own page and on the pages under it (an order, a product…). */
export function isAdminNavActive(pathname: string, url: string) {
  if (url === "/admin") return pathname === "/admin";
  return pathname === url || pathname.startsWith(`${url}/`);
}

/** The header title: the name of the menu item the current page belongs to. */
export function adminPageTitle(pathname: string) {
  const items = [
    ...adminNav.navMain.map((item) => ({ url: item.url, label: item.title })),
    ...adminNav.documents.map((item) => ({ url: item.url, label: item.name })),
  ];
  return items.find((item) => isAdminNavActive(pathname, item.url))?.label ?? "Store manager";
}
