import { GoogleGenAI } from "@google/genai";
import type { SallaCategory, SallaProduct } from "./salla";

export interface PriceComparisonItem {
  productId: number;
  name: string;
  categoryName: string;
  price: number;
  regularPrice: number;
  discountPercent: number;
  currency: string;
  productUrl: string;
  categoryAveragePrice: number;
  pricePosition: "أقل من متوسط القسم" | "مساوٍ لمتوسط القسم" | "أعلى من متوسط القسم";
  soldQuantity: number;
}

export interface CategoryRankingItem {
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

export interface StoreAnalysisResult {
  totalProducts: number;
  totalCategories: number;
  averagePrice: number;
  minPrice: number;
  maxPrice: number;
  bestCategoryName: string;
  bestCategoryScore: number;
  priceComparisons: PriceComparisonItem[];
  categoryRankings: CategoryRankingItem[];
  aiExplanation: string;
}

export async function analyzeStoreData(
  storeName: string,
  products: SallaProduct[],
  categories: SallaCategory[],
  competitorLinks: Array<{
    productName: string;
    ourPrice: number;
    competitorName: string;
    competitorPrice: number | null;
    competitorUrl: string;
  }> = []
): Promise<StoreAnalysisResult> {
  const validProducts = products.filter((p) => (p.price?.amount ?? 0) > 0);
  const prices = validProducts.map((p) => p.price.amount);

  const averagePrice =
    prices.length > 0 ? Number((prices.reduce((a, b) => a + b, 0) / prices.length).toFixed(2)) : 0;
  const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
  const maxPrice = prices.length > 0 ? Math.max(...prices) : 0;

  const categoryMap = new Map<
    string,
    {
      id: number;
      name: string;
      url: string;
      products: SallaProduct[];
    }
  >();

  for (const cat of categories) {
    categoryMap.set(String(cat.id), {
      id: cat.id,
      name: cat.name,
      url: cat.urls?.customer || "",
      products: [],
    });
  }

  for (const prod of validProducts) {
    const cats = prod.categories && prod.categories.length > 0 ? prod.categories : [];
    if (cats.length === 0) {
      const fallbackKey = "uncategorized";
      if (!categoryMap.has(fallbackKey)) {
        categoryMap.set(fallbackKey, {
          id: 0,
          name: "منتجات غير مصنفة",
          url: "",
          products: [],
        });
      }
      categoryMap.get(fallbackKey)!.products.push(prod);
    } else {
      for (const c of cats) {
        const key = String(c.id);
        if (!categoryMap.has(key)) {
          categoryMap.set(key, {
            id: c.id,
            name: c.name,
            url: c.urls?.customer || "",
            products: [],
          });
        }
        categoryMap.get(key)!.products.push(prod);
      }
    }
  }

  const categoryRankings: CategoryRankingItem[] = [];
  const categoryAvgMap = new Map<string, number>();

  for (const entry of categoryMap.values()) {
    const catPrices = entry.products.map((p) => p.price.amount);
    const count = entry.products.length;
    const avg = count > 0 ? Number((catPrices.reduce((a, b) => a + b, 0) / count).toFixed(2)) : 0;
    const min = count > 0 ? Math.min(...catPrices) : 0;
    const max = count > 0 ? Math.max(...catPrices) : 0;
    const totalSold = entry.products.reduce((sum, p) => sum + (p.sold_quantity ?? 0), 0);

    categoryAvgMap.set(entry.name, avg);

    const score = Number(
      (totalSold * 2.5 + count * 4 + (entry.url ? 10 : 0) + (avg > 0 ? 5 : 0)).toFixed(1)
    );

    let badge = "قسم جيد";
    if (score >= 60) badge = "الأفضل أداءً";
    else if (count >= 5 && totalSold === 0) badge = "يحتاج تسويق وروابط";
    else if (count === 0) badge = "قسم فارغ";

    categoryRankings.push({
      categoryId: entry.id,
      name: entry.name,
      categoryUrl: entry.url,
      productCount: count,
      averagePrice: avg,
      minPrice: min,
      maxPrice: max,
      totalSold,
      score,
      badge,
    });
  }

  categoryRankings.sort((a, b) => b.score - a.score);

  const bestCategory = categoryRankings[0] ?? {
    name: "لا توجد أقسام",
    score: 0,
  };

  const priceComparisons: PriceComparisonItem[] = validProducts.map((p) => {
    const catName = p.categories?.[0]?.name || "منتجات غير مصنفة";
    const catAvg = categoryAvgMap.get(catName) ?? averagePrice;
    const currentPrice = p.price.amount;
    const regularPrice = p.regular_price?.amount || currentPrice;
    const discountPercent =
      regularPrice > currentPrice
        ? Math.round(((regularPrice - currentPrice) / regularPrice) * 100)
        : 0;

    let pricePosition: PriceComparisonItem["pricePosition"] = "مساوٍ لمتوسط القسم";
    if (catAvg > 0) {
      if (currentPrice < catAvg * 0.9) pricePosition = "أقل من متوسط القسم";
      else if (currentPrice > catAvg * 1.1) pricePosition = "أعلى من متوسط القسم";
    }

    return {
      productId: p.id,
      name: p.name,
      categoryName: catName,
      price: currentPrice,
      regularPrice,
      discountPercent,
      currency: p.price.currency || "SAR",
      productUrl: p.urls?.customer || "",
      categoryAveragePrice: catAvg,
      pricePosition,
      soldQuantity: p.sold_quantity ?? 0,
    };
  });

  const aiExplanation = await generateArabicExplanation({
    storeName,
    totalProducts: validProducts.length,
    totalCategories: categoryRankings.length,
    averagePrice,
    minPrice,
    maxPrice,
    bestCategoryName: bestCategory.name,
    topCategories: categoryRankings.slice(0, 5),
    sampleComparisons: priceComparisons.slice(0, 10),
    competitorLinks,
  });

  return {
    totalProducts: validProducts.length,
    totalCategories: categoryRankings.length,
    averagePrice,
    minPrice,
    maxPrice,
    bestCategoryName: bestCategory.name,
    bestCategoryScore: bestCategory.score,
    priceComparisons,
    categoryRankings,
    aiExplanation,
  };
}

async function generateArabicExplanation(input: {
  storeName: string;
  totalProducts: number;
  totalCategories: number;
  averagePrice: number;
  minPrice: number;
  maxPrice: number;
  bestCategoryName: string;
  topCategories: CategoryRankingItem[];
  sampleComparisons: PriceComparisonItem[];
  competitorLinks: Array<{
    productName: string;
    ourPrice: number;
    competitorName: string;
    competitorPrice: number | null;
    competitorUrl: string;
  }>;
}): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return buildFallbackExplanation(input);
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const prompt = `أنت مستشار تجارة إلكترونية خبير في متاجر منصة سلة.
حلّل بيانات المتجر التالية واكتب شرحاً عربياً واضحاً ومباشراً ومفيداً للتاجر يشمل:
1. ملخص مقارنة الأسعار داخل المتجر (ومع المنافسين إن وُجدت روابط).
2. لماذا يُعد قسم "${input.bestCategoryName}" هو أفضل قسم حالياً، وما هي أفضل الأقسام الأخرى.
3. توصيات عملية لتحسين الروابط (روابط المنتجات والأقسام) وزيادة المبيعات وتعديل الأسعار.

البيانات:
- اسم المتجر: ${input.storeName}
- عدد المنتجات: ${input.totalProducts}
- عدد الأقسام: ${input.totalCategories}
- متوسط الأسعار: ${input.averagePrice} ريال (أقل سعر: ${input.minPrice}، أعلى سعر: ${input.maxPrice})
- أفضل الأقسام: ${JSON.stringify(input.topCategories, null, 2)}
- عينة مقارنة الأسعار: ${JSON.stringify(input.sampleComparisons, null, 2)}
- روابط المنافسين المضافة: ${JSON.stringify(input.competitorLinks, null, 2)}

اكتب الرد بأسلوب عملي منظم بنقاط واضحة بدون حشو.`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
    });

    return response.text || buildFallbackExplanation(input);
  } catch {
    return buildFallbackExplanation(input);
  }
}

function buildFallbackExplanation(input: {
  storeName: string;
  totalProducts: number;
  totalCategories: number;
  averagePrice: number;
  minPrice: number;
  maxPrice: number;
  bestCategoryName: string;
  topCategories: CategoryRankingItem[];
  competitorLinks: Array<{
    productName: string;
    ourPrice: number;
    competitorName: string;
    competitorPrice: number | null;
  }>;
}): string {
  const topCatsText = input.topCategories
    .slice(0, 3)
    .map(
      (c, i) =>
        `${i + 1}. **${c.name}** — ${c.productCount} منتج، متوسط السعر ${c.averagePrice} ر.س، المبيعات المسجلة: ${c.totalSold}`
    )
    .join("\n");

  const compText =
    input.competitorLinks.length > 0
      ? `تم رصد ${input.competitorLinks.length} رابط مقارنة مع المنافسين؛ تأكد من إبقاء منتجاتك الأساسية ضمن هامش تنافسي قريب من متوسط السوق.`
      : "لم يتم إضافة روابط منافسين بعد؛ يمكنك إضافة روابط منتجات المنافسين من تبويب (مقارنة المنافسين) للحصول على مقارنة مباشرة.";

  return `### التحليل التلقائي لمتجر ${input.storeName}

**1. ملخص مقارنة الأسعار:**
يحتوي المتجر حالياً على **${input.totalProducts} منتجاً** موزعة على **${input.totalCategories} قسماً** بمتوسط سعر **${input.averagePrice} ر.س** (تتراوح الأسعار بين ${input.minPrice} و ${input.maxPrice} ر.س). ${compText}

**2. أفضل الأقسام وأداؤها:**
يتصدر قسم **«${input.bestCategoryName}»** قائمة الأقسام الأفضل أداءً بناءً على تنوع المنتجات والمبيعات وجاهزية الروابط:
${topCatsText}

**3. توصيات الروابط ورفع التحويل:**
- ركّز حملاتك الإعلانية على روابط الأقسام الأعلى تقييماً وشارك روابطها المباشرة في البايو والواتساب.
- راجع المنتجات التي يظهر سعرها «أعلى من متوسط القسم» وقدّم لها عروضاً أو خصومات ذكية لرفع معدل الشراء.`;
}
