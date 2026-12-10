"use client";
import { usePathname } from "next/navigation";
import { adminPageTitle } from "@/data/static-data";

export default function AdminHeaderTitle() {
  const pathname = usePathname();
  return <h1 className="text-base font-medium">{adminPageTitle(pathname)}</h1>;
}
