import { prisma } from "./prisma";

const SALLA_API_BASE = "https://api.salla.dev/admin/v2";
const SALLA_TOKEN_URL = "https://accounts.salla.sa/oauth2/token";

export interface SallaProduct {
  id: number;
  name: string;
  price: { amount: number; currency: string };
  sale_price?: { amount: number; currency: string } | null;
  regular_price?: { amount: number; currency: string } | null;
  quantity?: number;
  status?: string;
  urls?: { customer?: string; admin?: string };
  categories?: Array<{ id: number; name: string; urls?: { customer?: string } }>;
  sold_quantity?: number;
}

export interface SallaCategory {
  id: number;
  name: string;
  status?: string;
  urls?: { customer?: string; admin?: string };
  items_count?: number;
}

/**
 * تجديد التوكن تلقائياً إذا انتهت صلاحيته (صلاحية توكن سلة 14 يوماً)
 */
export async function getValidAccessToken(merchantId: string): Promise<string> {
  const merchant = await prisma.merchant.findUnique({
    where: { id: merchantId },
  });

  if (!merchant) {
    throw new Error("المتجر غير مسجل في النظام.");
  }

  const now = new Date();
  const isExpiringSoon =
    merchant.tokenExpiresAt &&
    merchant.tokenExpiresAt.getTime() - now.getTime() < 5 * 60 * 1000;

  if (!isExpiringSoon || !merchant.refreshToken) {
    return merchant.accessToken;
  }

  const res = await fetch(SALLA_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.SALLA_CLIENT_ID || "",
      client_secret: process.env.SALLA_CLIENT_SECRET || "",
      grant_type: "refresh_token",
      refresh_token: merchant.refreshToken,
    }),
  });

  if (!res.ok) {
    return merchant.accessToken;
  }

  const data = await res.json();
  const newExpiresAt = data.expires_in
    ? new Date(Date.now() + Number(data.expires_in) * 1000)
    : new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);

  await prisma.merchant.update({
    where: { id: merchant.id },
    data: {
      accessToken: data.access_token,
      refreshToken: data.refresh_token || merchant.refreshToken,
      tokenExpiresAt: newExpiresAt,
    },
  });

  return data.access_token;
}

async function sallaGet<T>(accessToken: string, path: string): Promise<T> {
  const res = await fetch(`${SALLA_API_BASE}${path}`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/json",
    },
    cache: "no-store",
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`خطأ من واجهة سلة (${res.status}): ${errText}`);
  }

  return res.json();
}

export async function fetchStoreInfo(accessToken: string) {
  return sallaGet<{ data: { id: number; name: string; domain: string; email?: string } }>(
    accessToken,
    "/store/info"
  );
}

export async function fetchAllProducts(accessToken: string, maxPages = 3): Promise<SallaProduct[]> {
  const all: SallaProduct[] = [];
  for (let page = 1; page <= maxPages; page++) {
    const res = await sallaGet<{
      data: SallaProduct[];
      pagination?: { totalPages?: number };
    }>(accessToken, `/products?page=${page}&per_page=50`);
    if (Array.isArray(res.data)) {
      all.push(...res.data);
    }
    const totalPages = res.pagination?.totalPages ?? 1;
    if (page >= totalPages) break;
  }
  return all;
}

export async function fetchAllCategories(accessToken: string): Promise<SallaCategory[]> {
  const res = await sallaGet<{ data: SallaCategory[] }>(
    accessToken,
    "/categories?per_page=50"
  );
  return Array.isArray(res.data) ? res.data : [];
}
