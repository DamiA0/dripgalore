import { useCallback } from "react";
import { useAuth } from "@clerk/react";
import type { ApiProduct } from "../../data/products";

export type AdminProduct = ApiProduct & { active: boolean; createdAt: string };

export interface AdminOrder {
  id: string;
  createdAt: string;
  status: string;
  subtotal: number;
  delivery: number;
  total: number;
  items: { productId: string; name: string; colour: string; size: string; qty: number; unitPrice: number }[];
}

// An error from the admin API, with the list of problems if the form had mistakes
export class AdminError extends Error {
  status: number;
  errors: string[];
  constructor(message: string, status: number, errors: string[] = []) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

// Returns a fetch function that adds the signed-in user's Clerk token to every admin request.
// The Worker checks this token; nothing here is trusted on its own.
export function useAdminApi() {
  const { getToken } = useAuth();

  return useCallback(
    async <T,>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> => {
      const token = await getToken();
      const res = await fetch(`/api/admin${path}`, {
        method: init.method ?? "GET",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: init.body === undefined ? undefined : JSON.stringify(init.body),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; errors?: string[] };
      if (!res.ok) throw new AdminError(data.error ?? "Something went wrong.", res.status, data.errors);
      return data as T;
    },
    [getToken]
  );
}

// "2026-12-17 10:34:16" (UTC, from D1) -> "17/12/2026, 10:34"
export const formatDate = (sqlDate: string) =>
  new Date(`${sqlDate.replace(" ", "T")}Z`).toLocaleString("en-GB", { dateStyle: "short", timeStyle: "short" });
