import type {
  DealModel,
  MonthlyCashPoint,
  ProductionTier,
  SimulationOutput,
  SimulatorInput,
} from "./types";

/**
 * Pure, client-safe financial & 180-day working-capital cash-trough simulator
 * for Pakistan Prime-Time Drama & Digital Studio Economics.
 *
 * Shared across the interactive React workspace, the real-formula `.xlsx`
 * workbook builder, and the `POST /api/kits/[slug]/stress-test` API so every
 * surface agrees down to the dollar and rupee.
 */

const TIER_COST_PER_EP_PKR: Record<ProductionTier, number> = {
  "lean-digital": 1_750_000, // ~PKR 17.5 lakh / ep (emerging cast, agile digital shoot)
  "standard-primetime": 3_200_000, // ~PKR 32 lakh / ep (PKR 9.6 crore per 30-ep serial)
  "tentpole-a-list": 4_400_000, // ~PKR 44 lakh / ep (PKR 13.2 crore per 30-ep A-list cast/writer)
};

export const DOMESTIC_PK_RPM_USD = 0.45; // Verified PK domestic RPM band: $0.15-$0.85
export const DIASPORA_T1_RPM_USD = 7.5; // Verified UK/US/CA/UAE diaspora RPM band: $5.50-$12.00

export function clampSimulatorInput(partial: Partial<SimulatorInput>, base: SimulatorInput): SimulatorInput {
  const num = (v: unknown, fallback: number, min: number, max: number) => {
    const n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  };
  const tier: ProductionTier =
    partial.productionTier === "lean-digital" ||
    partial.productionTier === "standard-primetime" ||
    partial.productionTier === "tentpole-a-list"
      ? partial.productionTier
      : base.productionTier;
  const dealModel: DealModel =
    partial.dealModel === "work-for-hire-tv" ||
    partial.dealModel === "hybrid-digital-retained" ||
    partial.dealModel === "diaspora-youtube-first"
      ? partial.dealModel
      : base.dealModel;

  return {
    episodes: Math.round(num(partial.episodes, base.episodes, 6, 60)),
    productionTier: tier,
    fxPkrPerUsd: Number(num(partial.fxPkrPerUsd, base.fxPkrPerUsd, 220, 400).toFixed(2)),
    viewsPerEpMillions: Number(num(partial.viewsPerEpMillions, base.viewsPerEpMillions, 0.5, 60).toFixed(1)),
    diasporaViewSharePct: Math.round(num(partial.diasporaViewSharePct, base.diasporaViewSharePct, 5, 70)),
    dealModel,
    receivableDelayDays: Math.round(num(partial.receivableDelayDays, base.receivableDelayDays, 30, 240)),
    withholdingTaxPct: Number(num(partial.withholdingTaxPct, base.withholdingTaxPct, 0, 20).toFixed(1)),
    brandSponsorshipUsd: Math.round(num(partial.brandSponsorshipUsd, base.brandSponsorshipUsd, 0, 300_000)),
  };
}

export function computeKitSimulation(input: SimulatorInput): SimulationOutput {
  const fx = Math.max(100, input.fxPkrPerUsd);
  const costPerEpisodePkr = TIER_COST_PER_EP_PKR[input.productionTier];
  const costPerEpisodeUsd = costPerEpisodePkr / fx;
  const totalBudgetPkr = costPerEpisodePkr * input.episodes;
  const totalBudgetUsd = totalBudgetPkr / fx;

  // Line-item cost allocation grounded in Karachi/Lahore prime-time budgets
  const costBreakdownUsd = {
    writerAndScript: Math.round(totalBudgetUsd * 0.14),
    directorAndLeadCast: Math.round(totalBudgetUsd * 0.36),
    crewLocationsEquipment: Math.round(totalBudgetUsd * 0.29),
    postEditingSound: Math.round(totalBudgetUsd * 0.13),
    taxAndComplianceBuffer: Math.round(totalBudgetUsd * 0.08),
  };

  const totalViews = input.episodes * input.viewsPerEpMillions * 1_000_000;
  const diasporaRatio = input.diasporaViewSharePct / 100;
  const domesticRatio = 1 - diasporaRatio;

  // Gross YouTube earnings before channel/producer revenue split
  const rawDomesticYtUsd = (totalViews * domesticRatio / 1_000) * DOMESTIC_PK_RPM_USD;
  const rawDiasporaYtUsd = (totalViews * diasporaRatio / 1_000) * DIASPORA_T1_RPM_USD;
  const blendedYoutubeRpmUsd = domesticRatio * DOMESTIC_PK_RPM_USD + diasporaRatio * DIASPORA_T1_RPM_USD;

  let broadcastFee = 0;
  let producerYtShare = 0;
  let dubbingAndSyndication = 0;
  let brandShare = 1;

  if (input.dealModel === "work-for-hire-tv") {
    // Traditional TV commissioning: channel pays ~112% of production cost,
    // keeps 100% of YouTube/digital masters, and takes 70% of brand integrations.
    broadcastFee = totalBudgetUsd * 1.12;
    producerYtShare = 0;
    dubbingAndSyndication = 0;
    brandShare = 0.3;
  } else if (input.dealModel === "hybrid-digital-retained") {
    // Co-financed hybrid deal: lower upfront TV commission (82% of cost),
    // producer retains 45% YouTube digital revenue + Arabic/Turkish dubbing rights.
    broadcastFee = totalBudgetUsd * 0.82;
    producerYtShare = 0.45;
    dubbingAndSyndication = input.episodes * 1_350;
    brandShare = 0.75;
  } else {
    // Diaspora YouTube-First independent studio: zero TV channel license fee,
    // producer retains 100% YouTube USD payouts + dubbing/OTT licensing + brand deals.
    broadcastFee = 0;
    producerYtShare = 1.0;
    dubbingAndSyndication = input.episodes * 1_850;
    brandShare = 1.0;
  }

  const domesticYoutube = rawDomesticYtUsd * producerYtShare;
  const diasporaYoutube = rawDiasporaYtUsd * producerYtShare;
  const brandIntegrations = input.brandSponsorshipUsd * brandShare;
  const totalGross =
    broadcastFee + domesticYoutube + diasporaYoutube + dubbingAndSyndication + brandIntegrations;

  // FBR / SRB withholding & tax leakage on domestic broadcast & brand receipts
  // (Export/foreign AdSense wire inflows qualify for reduced IT/media export regimes, modeled at 25% of domestic rate)
  const domesticTaxable = broadcastFee + brandIntegrations * 0.6;
  const foreignInflows = domesticYoutube + diasporaYoutube + dubbingAndSyndication + brandIntegrations * 0.4;
  const withholdingTaxUsd =
    domesticTaxable * (input.withholdingTaxPct / 100) +
    foreignInflows * ((input.withholdingTaxPct * 0.25) / 100);

  const netProfitUsd = totalGross - withholdingTaxUsd - totalBudgetUsd;
  const netProfitPkr = netProfitUsd * fx;
  const netMarginPct = totalGross > 0 ? (netProfitUsd / totalGross) * 100 : -100;

  // Break-even YouTube views per episode (meaningful when producer retains digital share)
  const nonYtNetRevenue =
    broadcastFee + dubbingAndSyndication + brandIntegrations - withholdingTaxUsd;
  const remainingToCover = Math.max(0, totalBudgetUsd - nonYtNetRevenue);
  const breakEvenViewsPerEpMillions =
    producerYtShare > 0 && blendedYoutubeRpmUsd > 0
      ? Number(
          (
            remainingToCover /
            (input.episodes * producerYtShare * blendedYoutubeRpmUsd * 1_000)
          ).toFixed(2),
        )
      : 0;

  // 9-month cash-flow curve showing exact peak working-capital trough during receivable delays
  const delayMonths = Math.max(1, Math.min(6, Math.round(input.receivableDelayDays / 30)));
  const ytNetTotal = (domesticYoutube + diasporaYoutube) * (1 - (input.withholdingTaxPct * 0.25) / 100);
  const broadcastNet = broadcastFee * (1 - input.withholdingTaxPct / 100);
  const brandNet = brandIntegrations * (1 - (input.withholdingTaxPct * 0.6) / 100);
  const dubbingNet = dubbingAndSyndication * (1 - (input.withholdingTaxPct * 0.25) / 100);

  // Production cash goes out front-loaded over Months 1-4 (20%, 30%, 30%, 20%)
  const outWeights = [0.2, 0.3, 0.3, 0.2, 0, 0, 0, 0, 0];
  const monthlyCashFlow: MonthlyCashPoint[] = [];
  let cumulative = 0;
  let peakCashTroughUsd = 0;
  let peakTroughMonth = 1;

  for (let m = 1; m <= 9; m++) {
    const outflowUsd = Math.round(totalBudgetUsd * outWeights[m - 1]);
    let inflowUsd = 0;

    // Brand integration deposits arrive during production/airing (Months 2 & 4)
    if (m === 2) inflowUsd += brandNet * 0.4;
    if (m === 4) inflowUsd += brandNet * 0.6;

    // YouTube AdSense wires settle cleanly ~30 days after airing (Months 3-7)
    if (m >= 3 && m <= 7) {
      inflowUsd += ytNetTotal * [0, 0, 0.2, 0.28, 0.24, 0.16, 0.12][m - 1];
    }

    // Broadcaster invoices settle AFTER `delayMonths` starting from Month 3 airing
    const firstTvPayMonth = Math.min(9, 2 + delayMonths);
    const secondTvPayMonth = Math.min(9, firstTvPayMonth + 1);
    const thirdTvPayMonth = Math.min(9, secondTvPayMonth + 1);
    if (broadcastNet > 0) {
      if (m === firstTvPayMonth) inflowUsd += broadcastNet * 0.4;
      if (m === secondTvPayMonth) inflowUsd += broadcastNet * 0.35;
      if (m === thirdTvPayMonth) inflowUsd += broadcastNet * 0.25;
    }

    // Dubbing / global syndication licensing closes in Months 7-9
    if (m === 7) inflowUsd += dubbingNet * 0.5;
    if (m === 9) inflowUsd += dubbingNet * 0.5;

    inflowUsd = Math.round(inflowUsd);
    cumulative += inflowUsd - outflowUsd;
    if (cumulative < peakCashTroughUsd) {
      peakCashTroughUsd = cumulative;
      peakTroughMonth = m;
    }

    monthlyCashFlow.push({
      month: m,
      label: `M${m}`,
      outflowUsd,
      inflowUsd,
      cumulativeCashUsd: Math.round(cumulative),
    });
  }

  return {
    input,
    costPerEpisodePkr: Math.round(costPerEpisodePkr),
    costPerEpisodeUsd: Math.round(costPerEpisodeUsd),
    totalBudgetPkr: Math.round(totalBudgetPkr),
    totalBudgetUsd: Math.round(totalBudgetUsd),
    costBreakdownUsd,
    revenueUsd: {
      broadcastFee: Math.round(broadcastFee),
      domesticYoutube: Math.round(domesticYoutube),
      diasporaYoutube: Math.round(diasporaYoutube),
      dubbingAndSyndication: Math.round(dubbingAndSyndication),
      brandIntegrations: Math.round(brandIntegrations),
      totalGross: Math.round(totalGross),
    },
    withholdingTaxUsd: Math.round(withholdingTaxUsd),
    netProfitUsd: Math.round(netProfitUsd),
    netProfitPkr: Math.round(netProfitPkr),
    netMarginPct: Number(netMarginPct.toFixed(1)),
    peakCashTroughUsd: Math.round(Math.abs(peakCashTroughUsd)),
    peakCashTroughPkr: Math.round(Math.abs(peakCashTroughUsd) * fx),
    peakTroughMonth,
    breakEvenViewsPerEpMillions,
    blendedYoutubeRpmUsd: Number(blendedYoutubeRpmUsd.toFixed(2)),
    monthlyCashFlow,
  };
}
