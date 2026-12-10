import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { fetchStoreInfo } from "@/lib/salla";

function verifySallaWebhook(req: NextRequest, rawBody: string): boolean {
  const secret = process.env.SALLA_WEBHOOK_SECRET;
  if (!secret) return true;

  const signature = req.headers.get("x-salla-signature");
  const authHeader = req.headers.get("authorization");

  if (signature) {
    const computed = crypto
      .createHmac("sha256", secret)
      .update(rawBody)
      .digest("hex");
    return crypto.timingSafeEqual(
      Buffer.from(computed),
      Buffer.from(signature)
    );
  }

  if (authHeader && authHeader === `Bearer ${secret}`) {
    return true;
  }

  return false;
}

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();

    if (!verifySallaWebhook(req, rawBody)) {
      return NextResponse.json(
        { error: "توقيع Webhook غير صالح" },
        { status: 401 }
      );
    }

    const payload = JSON.parse(rawBody);
    const event: string = payload.event || "";
    const merchantId = String(payload.merchant || payload.data?.merchant || "");
    const data = payload.data || {};

    if (!merchantId) {
      return NextResponse.json({ ok: true, ignored: "No merchant id" });
    }

    if (event === "app.store.authorize") {
      const accessToken: string = data.access_token;
      const refreshToken: string | undefined = data.refresh_token;
      const expiresIn = Number(data.expires || data.expires_in || 1209600);
      const tokenExpiresAt = new Date(Date.now() + expiresIn * 1000);

      let storeName = `متجر ${merchantId}`;
      let storeDomain = "";
      let email = "";

      try {
        const info = await fetchStoreInfo(accessToken);
        storeName = info.data?.name || storeName;
        storeDomain = info.data?.domain || "";
        email = info.data?.email || "";
      } catch {
        // نكمل الحفظ حتى لو تعذر جلب بيانات المتجر الإضافية فوراً
      }

      await prisma.merchant.upsert({
        where: { sallaMerchantId: merchantId },
        update: {
          accessToken,
          refreshToken,
          tokenExpiresAt,
          storeName,
          storeDomain,
          email,
          subscriptionStatus: "ACTIVE",
        },
        create: {
          sallaMerchantId: merchantId,
          accessToken,
          refreshToken,
          tokenExpiresAt,
          storeName,
          storeDomain,
          email,
          subscriptionStatus: "ACTIVE",
        },
      });
    }

    if (
      event === "app.subscription.started" ||
      event === "app.subscription.renewed" ||
      event === "app.trial.started"
    ) {
      await prisma.merchant.updateMany({
        where: { sallaMerchantId: merchantId },
        data: {
          subscriptionStatus: event === "app.trial.started" ? "TRIAL" : "ACTIVE",
          subscriptionPlan: data.plan_name || data.plan || "الباقة الاحترافية",
          subscriptionEndsAt: data.end_date ? new Date(data.end_date) : null,
        },
      });
    }

    if (
      event === "app.subscription.expired" ||
      event === "app.subscription.canceled" ||
      event === "app.uninstalled"
    ) {
      await prisma.merchant.updateMany({
        where: { sallaMerchantId: merchantId },
        data: {
          subscriptionStatus:
            event === "app.subscription.expired" ? "EXPIRED" : "CANCELED",
        },
      });
    }

    return NextResponse.json({ ok: true, event });
  } catch (error) {
    console.error("Salla Webhook Error:", error);
    return NextResponse.json(
      { error: "خطأ داخلي أثناء معالجة إشعار سلة" },
      { status: 500 }
    );
  }
}
