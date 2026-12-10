"use client";

import { useEffect, useState } from "react";
import {
  BarChart3,
  CheckCircle2,
  ExternalLink,
  FolderKanban,
  Link2,
  Loader2,
  RefreshCw,
  Sparkles,
  Store,
  Tag,
} from "lucide-react";

interface PriceComparison {
  productId: number;
  name: string;
  categoryName: string;
  price: number;
  regularPrice: number;
  discountPercent: number;
  currency: string;
  productUrl: string;
  categoryAveragePrice: number;
  pricePosition: string;
  soldQuantity: number;
}

interface CategoryRanking {
  categoryId: number;
  name: string;
  categoryUrl: string;
  productCount: number;
  averagePrice: number;
  minPrice: number;
  maxPrice: number;
  totalSold: number;
  score: number;
  badge: string;
}

interface ReportData {
  totalProducts: number;
  totalCategories: number;
  averagePrice: number;
  minPrice: number;
  maxPrice: number;
  bestCategoryName: string;
  bestCategoryScore: number;
  priceComparisons: PriceComparison[];
  categoryRankings: CategoryRanking[];
  aiExplanation: string;
}

interface MerchantSummary {
  id: string;
  sallaMerchantId: string;
  storeName: string | null;
  storeDomain: string | null;
  subscriptionStatus: string;
  subscriptionPlan: string | null;
}

export default function DashboardPage() {
  const [merchants, setMerchants] = useState<MerchantSummary[]>([]);
  const [selectedMerchantId, setSelectedMerchantId] = useState<string>("");
  const [report, setReport] = useState<ReportData | null>(null);
  const [activeTab, setActiveTab] = useState<"overview" | "prices" | "categories" | "setup">(
    "overview"
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/merchants")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data.merchants) && data.merchants.length > 0) {
          setMerchants(data.merchants);
          const first = data.merchants[0];
          setSelectedMerchantId(first.id);
          if (first.analyses && first.analyses[0]) {
            const latest = first.analyses[0];
            setReport({
              totalProducts: latest.totalProducts,
              totalCategories: latest.totalCategories,
              averagePrice: latest.averagePrice,
              minPrice: latest.minPrice,
              maxPrice: latest.maxPrice,
              bestCategoryName: latest.bestCategoryName || "",
              bestCategoryScore: latest.bestCategoryScore || 0,
              priceComparisons: JSON.parse(latest.priceComparisons || "[]"),
              categoryRankings: JSON.parse(latest.categoryRankings || "[]"),
              aiExplanation: latest.aiExplanation || "",
            });
          }
        }
      })
      .catch(() => {});
  }, []);

  async function runAnalysis(demo = false) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          merchantId: demo ? undefined : selectedMerchantId || undefined,
          demo,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "تعذر تشغيل التحليل");
      setReport(data.report);
    } catch (err) {
      setError(err instanceof Error ? err.message : "حدث خطأ غير متوقع");
    } finally {
      setLoading(false);
    }
  }

  const currentMerchant = merchants.find((m) => m.id === selectedMerchantId);

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-salla-500 text-white shadow-sm">
              <Sparkles className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900">
                المحلل الذكي لمتاجر سلة
              </h1>
              <p className="text-xs text-slate-500">
                مقارنة الأسعار، أفضل الأقسام، والروابط الذكية تلقائياً
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {merchants.length > 0 ? (
              <select
                value={selectedMerchantId}
                onChange={(e) => setSelectedMerchantId(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
              >
                {merchants.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.storeName || `متجر ${m.sallaMerchantId}`} ({m.subscriptionStatus})
                  </option>
                ))}
              </select>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700">
                <Store className="h-3.5 w-3.5" />
                وضع المعاينة التجريبي
              </span>
            )}

            <button
              onClick={() => runAnalysis(merchants.length === 0)}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg bg-salla-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-salla-700 disabled:opacity-60"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
              {merchants.length > 0 ? "تشغيل التحليل التلقائي" : "تجربة التحليل التلقائي"}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8">
        {error && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="mb-6 flex flex-wrap gap-2 border-b border-slate-200 pb-3">
          <TabButton
            active={activeTab === "overview"}
            onClick={() => setActiveTab("overview")}
            icon={<Sparkles className="h-4 w-4" />}
            label="الشرح التلقائي والملخص"
          />
          <TabButton
            active={activeTab === "prices"}
            onClick={() => setActiveTab("prices")}
            icon={<Tag className="h-4 w-4" />}
            label="مقارنة الأسعار"
          />
          <TabButton
            active={activeTab === "categories"}
            onClick={() => setActiveTab("categories")}
            icon={<FolderKanban className="h-4 w-4" />}
            label="أفضل الأقسام والروابط"
          />
          <TabButton
            active={activeTab === "setup"}
            onClick={() => setActiveTab("setup")}
            icon={<Link2 className="h-4 w-4" />}
            label="حالة الربط مع سلة"
          />
        </div>

        {!report && activeTab !== "setup" ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <BarChart3 className="mx-auto mb-3 h-10 w-10 text-salla-500" />
            <h2 className="text-lg font-bold text-slate-800">
              جاهز لتحليل متجرك تلقائياً
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
              اضغط على زر «{merchants.length > 0 ? "تشغيل التحليل التلقائي" : "تجربة التحليل التلقائي"}» بالأعلى لجلب المنتجات والأقسام ومقارنة الأسعار وتوليد الشرح الذكي فوراً.
            </p>
          </div>
        ) : (
          <>
            {activeTab === "overview" && report && (
              <div className="space-y-6">
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <StatCard title="إجمالي المنتجات" value={`${report.totalProducts} منتج`} />
                  <StatCard title="عدد الأقسام" value={`${report.totalCategories} قسم`} />
                  <StatCard title="متوسط الأسعار" value={`${report.averagePrice} ر.س`} />
                  <StatCard title="أفضل قسم" value={report.bestCategoryName || "—"} highlight />
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <div className="mb-4 flex items-center gap-2 text-salla-700">
                    <Sparkles className="h-5 w-5" />
                    <h2 className="text-base font-bold">الشرح التلقائي والتوصيات الذكية</h2>
                  </div>
                  <div className="whitespace-pre-line text-sm leading-7 text-slate-700">
                    {report.aiExplanation}
                  </div>
                </div>
              </div>
            )}

            {activeTab === "prices" && report && (
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full text-right text-sm">
                    <thead className="bg-slate-100 text-xs font-semibold text-slate-600">
                      <tr>
                        <th className="px-4 py-3">المنتج</th>
                        <th className="px-4 py-3">القسم</th>
                        <th className="px-4 py-3">السعر الحالي</th>
                        <th className="px-4 py-3">متوسط القسم</th>
                        <th className="px-4 py-3">الموقف السعري</th>
                        <th className="px-4 py-3">الرابط</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {report.priceComparisons.map((item) => (
                        <tr key={item.productId} className="hover:bg-slate-50">
                          <td className="px-4 py-3 font-medium text-slate-900">
                            {item.name}
                          </td>
                          <td className="px-4 py-3 text-slate-600">{item.categoryName}</td>
                          <td className="px-4 py-3 font-semibold text-slate-900">
                            {item.price} {item.currency}
                            {item.discountPercent > 0 && (
                              <span className="mr-2 rounded bg-emerald-50 px-1.5 py-0.5 text-xs text-emerald-700">
                                خصم {item.discountPercent}%
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-slate-600">
                            {item.categoryAveragePrice} {item.currency}
                          </td>
                          <td className="px-4 py-3">
                            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                              {item.pricePosition}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            {item.productUrl ? (
                              <a
                                href={item.productUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-salla-600 hover:underline"
                              >
                                فتح الرابط <ExternalLink className="h-3.5 w-3.5" />
                              </a>
                            ) : (
                              "—"
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {activeTab === "categories" && report && (
              <div className="grid gap-4 md:grid-cols-2">
                {report.categoryRankings.map((cat, idx) => (
                  <div
                    key={`${cat.categoryId}-${idx}`}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="text-xs font-semibold text-salla-600">
                          الترتيب #{idx + 1} • {cat.badge}
                        </span>
                        <h3 className="mt-1 text-base font-bold text-slate-900">
                          {cat.name}
                        </h3>
                      </div>
                      <span className="rounded-lg bg-salla-50 px-2.5 py-1 text-xs font-bold text-salla-700">
                        النقاط: {cat.score}
                      </span>
                    </div>

                    <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center text-xs">
                      <div>
                        <div className="text-slate-500">المنتجات</div>
                        <div className="mt-0.5 font-bold text-slate-900">{cat.productCount}</div>
                      </div>
                      <div>
                        <div className="text-slate-500">متوسط السعر</div>
                        <div className="mt-0.5 font-bold text-slate-900">{cat.averagePrice} ر.س</div>
                      </div>
                      <div>
                        <div className="text-slate-500">المبيعات</div>
                        <div className="mt-0.5 font-bold text-slate-900">{cat.totalSold}</div>
                      </div>
                    </div>

                    {cat.categoryUrl && (
                      <div className="mt-4">
                        <a
                          href={cat.categoryUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-salla-600 hover:underline"
                        >
                          <Link2 className="h-3.5 w-3.5" />
                          رابط القسم المباشر
                        </a>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {activeTab === "setup" && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-bold text-slate-900">
              إعدادات الربط مع شركاء سلة (Easy Mode)
            </h2>
            <div className="mt-4 space-y-3 text-sm text-slate-700">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-salla-600" />
                <span>
                  نقطة استقبال Webhook في سلة:{" "}
                  <code className="rounded bg-slate-100 px-2 py-0.5 text-xs">
                    /api/salla/webhook
                  </code>
                </span>
              </div>
              <p className="text-slate-600">
                عندما يشتري التاجر التطبيق أو يشترك فيه من متجر تطبيقات سلة، ترسل سلة حدث{" "}
                <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">
                  app.store.authorize
                </code>{" "}
                وحدث{" "}
                <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">
                  app.subscription.started
                </code>{" "}
                تلقائياً لتفعيل حساب التاجر دون أي خطوات يدوية.
              </p>
              {currentMerchant && (
                <div className="mt-4 rounded-xl bg-salla-50 p-4 text-xs text-salla-900">
                  المتجر النشط حالياً: <strong>{currentMerchant.storeName}</strong> — حالة الاشتراك:{" "}
                  <strong>{currentMerchant.subscriptionStatus}</strong>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition ${
        active
          ? "bg-salla-600 text-white shadow-sm"
          : "bg-white text-slate-600 hover:bg-slate-100"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

function StatCard({
  title,
  value,
  highlight = false,
}: {
  title: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl border p-5 shadow-sm ${
        highlight
          ? "border-salla-200 bg-salla-50"
          : "border-slate-200 bg-white"
      }`}
    >
      <div className="text-xs font-medium text-slate-500">{title}</div>
      <div className="mt-1.5 text-xl font-bold text-slate-900">{value}</div>
    </div>
  );
}
