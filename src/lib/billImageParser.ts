export type BillItemField =
  | "description"
  | "gross"
  | "netWt"
  | "touch"
  | "w"
  | "fine"
  | "wt1000pcs"
  | "rate"
  | "amount";

export type ExtractedBillItem = {
  description: string;
  gross: string;
  netWt: string;
  touch: string;
  w: string;
  fine: string;
  wt1000pcs: string;
  rate: string;
  amount: string;
};

export type BillImageParseResult =
  | {
      success: true;
      items: ExtractedBillItem[];
      matchedFields: BillItemField[];
      skippedFields: BillItemField[];
    }
  | {
      success: false;
      error: string;
      matchedFields: BillItemField[];
      missingFields: BillItemField[];
    };

export type OcrWord = {
  text: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  confidence: number;
};

type VisualRow = {
  words: OcrWord[];
  avgCy: number;
  minY0: number;
  maxY1: number;
};

type DetectedColumn = {
  field: BillItemField;
  x0: number;
  x1: number;
  centerX: number;
  centerY: number;
  rawHeader: string;
};

export const REQUIRED_BILL_FIELDS: BillItemField[] = [
  "description",
  "gross",
  "netWt",
  "touch",
  "w",
  "fine",
  "wt1000pcs",
  "rate",
  "amount",
];

export const FIELD_DISPLAY_LABELS: Record<BillItemField, string> = {
  description: "Item Name (Description)",
  gross: "Gross (GROSS(G))",
  netWt: "Net Wt (NET WT(G))",
  touch: "Touch (TOUCH)",
  w: "W (W)",
  fine: "Fine (FINE)",
  wt1000pcs: "Wt1000 PCS (WT/1000 PCS)",
  rate: "Rate (RATE(/KG))",
  amount: "Amt (AMT)",
};

const BORDER_CHAR_REGEX = /^[|¦[\]{}()_—–\-\\/=]+$/;

function sanitizeWordText(raw: string): string {
  return raw
    .replace(/^[|¦[\]()_:;]+|[|¦[\]()_:;]+$/g, "")
    .trim();
}

/**
 * Match a candidate header phrase (1 to 3 adjacent/stacked header words)
 * strictly against the 9 allowed bill-item fields.
 */
export function matchHeaderField(rawText: string): BillItemField | null {
  const cleaned = rawText
    .replace(/[|¦[\]{}()_]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return null;

  const lower = cleaned.toLowerCase();
  const compact = lower.replace(/[^a-z0-9]/g, "");
  if (!compact) return null;

  // 1. wt1000pcs (check before "w" or generic tokens)
  if (
    compact === "wt1000pcs" ||
    compact === "wt1000pc" ||
    compact === "wt1000" ||
    compact === "wtl000pcs" ||
    compact === "wti000pcs" ||
    compact === "1000pcs" ||
    compact === "1000pc" ||
    /^(?:t?w[a-z]{0,2}(?:[1il2]?[0o]{3}|[1il2]?[0o]{2}[0og]|oco)(?:p?[co0]?[s5]?|ecs?|rcs?)?|(?:[1il2]?[0o]{3}|[1il2]?[0o]{2}[0og])(?:p[co0]?[s5]?|ecs?))$/i.test(compact) ||
    /^wt\s*\/?\s*[1il]000\s*(pcs?|pos|p)?$/i.test(lower) ||
    /^wt\s*1000\s*(pcs?|pos)?$/i.test(lower)
  ) {
    return "wt1000pcs";
  }

  // 2. netWt (check before "w" and before "gross")
  if (
    compact === "netwt" ||
    compact === "netwtg" ||
    compact === "netwi" ||
    compact === "netweight" ||
    compact === "netweightg" ||
    compact === "netg" ||
    /^net\s*\.?\s*(wt|wi|weight)?\s*(\(?\s*g\s*\)?)?$/i.test(lower)
  ) {
    return "netWt";
  }

  // 3. gross
  if (
    compact === "gross" ||
    compact === "grossg" ||
    compact === "grosswt" ||
    compact === "grosswtg" ||
    compact === "grossweight" ||
    compact === "grwt" ||
    compact === "grwtg" ||
    /^gross\s*(wt|weight)?\s*(\(?\s*g\s*\)?)?$/i.test(lower) ||
    /^gr\.?\s*wt\.?\s*(\(?\s*g\s*\)?)?$/i.test(lower)
  ) {
    return "gross";
  }

  // 4. description / item name (also tolerate OCR l/t for I, rn for m, or border-clipped "Item")
  if (
    compact === "itemname" ||
    compact === "ltemname" ||
    compact === "ttemname" ||
    compact === "temname" ||
    compact === "itenname" ||
    compact === "itemnarne" ||
    compact === "ltemnarne" ||
    compact === "item" ||
    compact === "ltem" ||
    compact === "ttem" ||
    compact === "items" ||
    compact === "description" ||
    compact === "desc" ||
    compact === "particulars" ||
    compact === "particular" ||
    compact === "productname" ||
    compact === "itemdescription" ||
    /^[il1t]{0,2}te[mn]\s*n?a[mr]n?e?$/i.test(lower) ||
    /^(description|particulars?)$/i.test(lower)
  ) {
    return "description";
  }

  // 5. touch
  if (
    compact === "touch" ||
    compact === "tunch" ||
    compact === "tuch" ||
    compact === "touchg" ||
    /^touch\s*(%)?$/i.test(lower)
  ) {
    return "touch";
  }

  // 6. fine / finne
  if (
    compact === "fine" ||
    compact === "finne" ||
    compact === "fineg" ||
    compact === "finneg" ||
    compact === "flne" ||
    compact === "f1ne" ||
    compact === "silverfine" ||
    /^(fine|finne)\s*(\(?\s*g\s*\)?)?$/i.test(lower)
  ) {
    return "fine";
  }

  // 7. rate
  if (
    compact === "rate" ||
    compact === "ratekg" ||
    compact === "rateperkg" ||
    compact === "rateg" ||
    /^rate\s*(\(?\s*\/?\s*kg\s*\)?)?$/i.test(lower)
  ) {
    return "rate";
  }

  // 8. amount / amt (including common OCR variants on receipt borders: amto, amit, amti)
  if (
    compact === "amt" ||
    compact === "amto" ||
    compact === "amit" ||
    compact === "amti" ||
    compact === "amount" ||
    compact === "totalamt" ||
    /^(amt|amto|amount)\.?$/i.test(lower)
  ) {
    return "amount";
  }

  // 9. w (strict check so "wt" / "weight" never false-match)
  if (
    compact === "w" ||
    compact === "wastage" ||
    compact === "west" ||
    compact === "ghat" ||
    /^w\.?$/i.test(lower)
  ) {
    return "w";
  }

  return null;
}

function isSerialColumnHeader(rawText: string): boolean {
  const compact = rawText.toLowerCase().replace(/[^a-z0-9#]/g, "");
  return (
    compact === "#" ||
    compact === "sr" ||
    compact === "srno" ||
    compact === "sno" ||
    compact === "slno" ||
    compact === "no" ||
    compact === "sino"
  );
}

function groupWordsIntoVisualRows(
  words: OcrWord[],
  slope = 0,
  refX = 0
): VisualRow[] {
  const cleanWords = words
    .map((w) => ({ ...w, text: sanitizeWordText(w.text) }))
    .filter((w) => w.text.length > 0 && !BORDER_CHAR_REGEX.test(w.text));

  if (cleanWords.length === 0) return [];

  const heights = cleanWords
    .map((w) => Math.max(1, w.y1 - w.y0))
    .sort((a, b) => a - b);
  const medianH = heights[Math.floor(heights.length / 2)] || 20;
  const rowTolerance = Math.max(8, medianH * 0.62);

  const getAdjustedCy = (w: OcrWord) => {
    const cx = (w.x0 + w.x1) / 2;
    const cy = (w.y0 + w.y1) / 2;
    return cy - slope * (cx - refX);
  };

  const sorted = [...cleanWords].sort(
    (a, b) => getAdjustedCy(a) - getAdjustedCy(b)
  );

  const rows: VisualRow[] = [];
  for (const w of sorted) {
    const cy = getAdjustedCy(w);
    const lastRow = rows[rows.length - 1];
    if (lastRow && Math.abs(cy - lastRow.avgCy) <= rowTolerance) {
      lastRow.words.push(w);
      const count = lastRow.words.length;
      lastRow.avgCy = (lastRow.avgCy * (count - 1) + cy) / count;
      lastRow.minY0 = Math.min(lastRow.minY0, w.y0);
      lastRow.maxY1 = Math.max(lastRow.maxY1, w.y1);
    } else {
      rows.push({
        words: [w],
        avgCy: cy,
        minY0: w.y0,
        maxY1: w.y1,
      });
    }
  }

  for (const row of rows) {
    row.words.sort((a, b) => a.x0 - b.x0);
  }

  return rows;
}

type HeaderToken = {
  text: string;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
};

function buildHeaderCandidates(rows: VisualRow[], rowIdx: number): {
  tokens: HeaderToken[];
  consumedRowCount: number;
  headerBottomY: number;
  headerTopY: number;
} {
  const row1 = rows[rowIdx];
  const row2 = rows[rowIdx + 1];

  const avgH =
    row1.words.reduce((s, w) => s + Math.max(1, w.y1 - w.y0), 0) /
    Math.max(1, row1.words.length);

  // Check if row2 is close enough below row1 to be the second line of a wrapped header
  const canMergeRow2 =
    Boolean(row2) &&
    row2.avgCy - row1.avgCy <= Math.max(18, avgH * 2.2) &&
    row2.words.filter((w) => /^\d+(\.\d+)?$/.test(w.text)).length < 3;

  if (!canMergeRow2 || !row2) {
    return {
      tokens: row1.words.map((w) => ({
        text: w.text,
        x0: w.x0,
        x1: w.x1,
        y0: w.y0,
        y1: w.y1,
      })),
      consumedRowCount: 1,
      headerTopY: row1.minY0,
      headerBottomY: row1.maxY1,
    };
  }

  const merged: HeaderToken[] = row1.words.map((w) => ({
    text: w.text,
    x0: w.x0,
    x1: w.x1,
    y0: w.y0,
    y1: w.y1,
  }));

  for (const w2 of row2.words) {
    const cx2 = (w2.x0 + w2.x1) / 2;
    const overlap = merged.find(
      (m) =>
        (cx2 >= m.x0 - 8 && cx2 <= m.x1 + 8) ||
        Math.min(m.x1, w2.x1) - Math.max(m.x0, w2.x0) > 4
    );
    if (overlap) {
      overlap.text = `${overlap.text} ${w2.text}`;
      overlap.x0 = Math.min(overlap.x0, w2.x0);
      overlap.x1 = Math.max(overlap.x1, w2.x1);
      overlap.y0 = Math.min(overlap.y0, w2.y0);
      overlap.y1 = Math.max(overlap.y1, w2.y1);
    } else {
      merged.push({
        text: w2.text,
        x0: w2.x0,
        x1: w2.x1,
        y0: w2.y0,
        y1: w2.y1,
      });
    }
  }

  merged.sort((a, b) => a.x0 - b.x0);
  return {
    tokens: merged,
    consumedRowCount: 2,
    headerTopY: Math.min(row1.minY0, row2.minY0),
    headerBottomY: Math.max(row1.maxY1, row2.maxY1),
  };
}

function splitGluedHeaderTokens(tokens: HeaderToken[]): HeaderToken[] {
  const expanded: HeaderToken[] = [];
  for (const tok of tokens) {
    // Split glued CamelCase / suffix-prefix header tokens like "WetooopcsRate" or "GrossNetWt"
    if (!matchHeaderField(tok.text) && tok.text.length >= 7) {
      const splitParts = tok.text
        .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
        .replace(/(pcs|ecs|pc)(?=[a-z])/gi, "$1 ")
        .split(/\s+/)
        .filter(Boolean);
      if (splitParts.length > 1) {
        const totalChars = tok.text.length;
        const width = tok.x1 - tok.x0;
        let offsetChars = 0;
        for (const part of splitParts) {
          const startRatio = offsetChars / totalChars;
          offsetChars += part.length;
          const endRatio = Math.min(1, offsetChars / totalChars);
          expanded.push({
            text: part,
            x0: tok.x0 + width * startRatio,
            x1: tok.x0 + width * endRatio,
            y0: tok.y0,
            y1: tok.y1,
          });
        }
        continue;
      }
    }
    expanded.push(tok);
  }
  return expanded;
}

function detectColumnsInTokens(rawTokens: HeaderToken[]): {
  columns: DetectedColumn[];
  srHeaderX1: number | null;
  unmatchedTokens: HeaderToken[];
} {
  const tokens = splitGluedHeaderTokens(rawTokens);
  const columns: DetectedColumn[] = [];
  const usedFields = new Set<BillItemField>();
  const unmatchedTokens: HeaderToken[] = [];
  let srHeaderX1: number | null = null;

  let i = 0;
  while (i < tokens.length) {
    let matched = false;

    for (const span of [3, 2, 1]) {
      if (i + span > tokens.length) continue;

      const slice = tokens.slice(i, i + span);
      if (span > 1) {
        let tooFar = false;
        for (let k = 0; k < slice.length - 1; k++) {
          const tokenH = Math.max(10, slice[k].y1 - slice[k].y0);
          const gap = slice[k + 1].x0 - slice[k].x1;
          if (gap > tokenH * 2.5) {
            tooFar = true;
            break;
          }
        }
        if (tooFar) continue;
      }

      const phrase = slice.map((t) => t.text).join(" ");
      const field = matchHeaderField(phrase);
      if (field && !usedFields.has(field)) {
        const x0 = slice[0].x0;
        const x1 = slice[slice.length - 1].x1;
        const y0 = Math.min(...slice.map((t) => t.y0));
        const y1 = Math.max(...slice.map((t) => t.y1));
        columns.push({
          field,
          x0,
          x1,
          centerX: (x0 + x1) / 2,
          centerY: (y0 + y1) / 2,
          rawHeader: phrase,
        });
        usedFields.add(field);
        i += span;
        matched = true;
        break;
      }
    }

    if (!matched) {
      const tok = tokens[i];
      if (columns.length === 0 && isSerialColumnHeader(tok.text)) {
        srHeaderX1 = tok.x1;
      } else {
        unmatchedTokens.push(tok);
      }
      i += 1;
    }
  }

  return { columns, srHeaderX1, unmatchedTokens };
}

/** Minimum OCR confidence for a data token to be treated as visibly readable */
const MIN_VISIBLE_DATA_CONFIDENCE = 15;
const MIN_VISIBLE_SINGLE_CHAR_CONFIDENCE = 35;

function isWordVisiblyReadable(w: OcrWord): boolean {
  const clean = w.text.replace(/[^a-zA-Z0-9.]/g, "");
  if (!clean) return false;
  if (clean.length <= 1) {
    return w.confidence >= MIN_VISIBLE_SINGLE_CHAR_CONFIDENCE;
  }
  return w.confidence >= MIN_VISIBLE_DATA_CONFIDENCE;
}

function cleanSingleNumericToken(raw: string): string {
  let s = raw.trim();
  if (!s) return "";

  // Strip currency symbols and unit suffixes like /Kg, /Ke, /Ks, 'ks, 500g
  s = s
    .replace(/[₹]/g, "")
    .replace(/[/'][kK][a-zA-Z]*[.,:;!?]*$/g, "")
    .replace(/(\d)\s*(?:gms?|kgs?|pcs?|g)\b/gi, "$1")
    .replace(/\b(?:rs\.?|inr|gms?|kgs?|pcs?)\b/gi, "")
    .replace(/(\d),(?=\d{3}(?:[.,]|$))/g, "$1")
    .replace(/,/g, ".")
    .replace(/^[~>*`'"()[\]{}:;]+|[~>*`'"()[\]{}:;,.!?]+$/g, "")
    .replace(/\s+/g, "");

  if (!s || s === "-" || s === "—" || s === "–") {
    return "";
  }

  // Fix common OCR digit confusions only if the token is predominantly numeric
  const digitRatio = (s.match(/\d/g) || []).length / Math.max(1, s.length);
  if (digitRatio < 0.4) {
    return "";
  }

  s = s
    .replace(/[OoQq]/g, "0")
    .replace(/[Il|!]/g, "1")
    .replace(/S/g, "5");

  // Handle thousand separators turned into dots like 1.250.00 -> 1250.00
  const dotParts = s.split(".");
  if (dotParts.length > 2) {
    const last = dotParts.pop()!;
    s = `${dotParts.join("")}.${last}`;
  }

  const match = s.match(/^[-+]?\d+(?:\.\d+)?$/);
  if (match) {
    return match[0];
  }

  const embedded = s.match(/(\d+(?:\.\d+)?)/);
  if (embedded && digitRatio >= 0.5) {
    return embedded[1];
  }

  return "";
}

function extractNumericFromTokens(tokens: string[]): string {
  if (tokens.length === 0) return "";

  // Try individual tokens first so stray pen checkmarks (e.g. "v", "~", ">") don't break clean numbers
  const candidates = tokens
    .map((t) => cleanSingleNumericToken(t))
    .filter((v) => v !== "");

  if (candidates.length > 0) {
    // Prefer the token with digits & decimal (or longest numeric token)
    return candidates.sort((a, b) => b.length - a.length)[0];
  }

  // Fallback: try combined string (e.g. "1 088" or "650. 00/Kg")
  return cleanSingleNumericToken(tokens.join(""));
}

function isSummaryOrFooterRow(descriptionText: string, allRowText: string): boolean {
  const descLower = descriptionText.toLowerCase().trim();
  const fullLower = allRowText.toLowerCase().trim();

  const footerPattern =
    /^(grand\s*total|sub\s*total|subtotal|totals?|net\s*amount|net\s*total|bill\s*total|gross\s*total|closing\s*balance|outstanding|previous\s*(amt|amount|fine|balance)|labour|discount|round\s*off|cgst|sgst|igst|gst|balance|remarks?|signature|authorised|thank\s*you)\b/i;

  if (footerPattern.test(descLower)) return true;
  if (
    !descLower &&
    /\b(totals?|grand\s*total|sub\s*total|net\s*amount|closing\s*balance)\b/i.test(fullLower)
  ) {
    return true;
  }
  return false;
}

function estimateHeaderSlope(columns: DetectedColumn[]): { slope: number; refX: number } {
  if (columns.length < 3) return { slope: 0, refX: 0 };

  const n = columns.length;
  const meanX = columns.reduce((s, c) => s + c.centerX, 0) / n;
  const meanY = columns.reduce((s, c) => s + c.centerY, 0) / n;

  let num = 0;
  let den = 0;
  for (const c of columns) {
    const dx = c.centerX - meanX;
    num += dx * (c.centerY - meanY);
    den += dx * dx;
  }

  if (den < 1) return { slope: 0, refX: meanX };
  const slope = num / den;
  // Clamp to realistic slight tilt (<= ~6 degrees)
  if (Math.abs(slope) < 0.002 || Math.abs(slope) > 0.12) {
    return { slope: 0, refX: meanX };
  }
  return { slope, refX: meanX };
}

/**
 * Estimate global horizontal tilt slope (dy/dx) from OCR word bounding boxes
 * so slightly tilted receipt photos align along crisp horizontal rows.
 */
function estimateWordCloudSlope(words: OcrWord[]): { slope: number; refX: number } {
  const valid = words.filter((w) => w.text.trim().length >= 2);
  if (valid.length < 10) return { slope: 0, refX: 0 };

  let minX = Number.POSITIVE_INFINITY;
  let maxX = 0;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = 0;
  for (const w of valid) {
    if (w.x0 < minX) minX = w.x0;
    if (w.x1 > maxX) maxX = w.x1;
    if (w.y0 < minY) minY = w.y0;
    if (w.y1 > maxY) maxY = w.y1;
  }

  const refX = (minX + maxX) / 2;
  const binSize = 10;
  const spanY = Math.max(100, maxY - minY);
  const binCount = Math.ceil(spanY / binSize) + 40;
  const bins = new Int32Array(binCount);

  let bestSlope = 0;
  let bestScore = -1;
  for (let slope = -0.06; slope <= 0.06; slope += 0.002) {
    bins.fill(0);
    for (const w of valid) {
      const cx = (w.x0 + w.x1) / 2;
      const cy = (w.y0 + w.y1) / 2 - slope * (cx - refX);
      const b = Math.floor((cy - minY) / binSize) + 20;
      if (b >= 0 && b < binCount) bins[b]++;
    }
    let score = 0;
    for (let i = 0; i < binCount; i++) {
      score += bins[i] * bins[i];
    }
    if (score > bestScore) {
      bestScore = score;
      bestSlope = slope;
    }
  }

  return Math.abs(bestSlope) >= 0.002 ? { slope: bestSlope, refX } : { slope: 0, refX };
}

/**
 * Pure spatial table parser that operates on OCR words.
 * Only checks the 9 specified bill-item fields and ignores all other bill details.
 */
type ParseDiagnostics = {
  result: BillImageParseResult;
  headerBand?: {
    topY: number;
    bottomY: number;
  };
};

function parseBillItemsWithDiagnostics(words: OcrWord[]): ParseDiagnostics {
  const wordCloudTilt = estimateWordCloudSlope(words);
  const initialRows = groupWordsIntoVisualRows(
    words,
    wordCloudTilt.slope,
    wordCloudTilt.refX
  );
  if (initialRows.length === 0) {
    return {
      result: {
        success: false,
        error: "No readable text found in the uploaded image.",
        matchedFields: [],
        missingFields: [...REQUIRED_BILL_FIELDS],
      },
    };
  }

  let bestHeader: {
    rowIdx: number;
    columns: DetectedColumn[];
    srHeaderX1: number | null;
    unmatchedTokens: HeaderToken[];
    consumedRowCount: number;
    headerTopY: number;
    headerBottomY: number;
  } | null = null;

  for (let r = 0; r < initialRows.length; r++) {
    const singleCandidate = buildHeaderCandidates([initialRows[r]], 0);
    const singleDetected = detectColumnsInTokens(singleCandidate.tokens);

    const doubleCandidate = buildHeaderCandidates(initialRows, r);
    const doubleDetected =
      doubleCandidate.consumedRowCount > 1
        ? detectColumnsInTokens(doubleCandidate.tokens)
        : null;

    const chosen =
      doubleDetected &&
      doubleDetected.columns.length > singleDetected.columns.length
        ? {
            rowIdx: r,
            ...doubleDetected,
            consumedRowCount: doubleCandidate.consumedRowCount,
            headerTopY: doubleCandidate.headerTopY,
            headerBottomY: doubleCandidate.headerBottomY,
          }
        : {
            rowIdx: r,
            ...singleDetected,
            consumedRowCount: 1,
            headerTopY: initialRows[r].minY0,
            headerBottomY: initialRows[r].maxY1,
          };

    if (!bestHeader || chosen.columns.length > bestHeader.columns.length) {
      bestHeader = chosen;
    }

    if (bestHeader.columns.length === REQUIRED_BILL_FIELDS.length) {
      break;
    }
  }

  if (!bestHeader || bestHeader.columns.length === 0) {
    return {
      result: {
        success: false,
        error:
          "Required bill item columns were not found in this image. Please upload an image displaying: Item Name, Gross, Net Wt, Touch, W, Fine, Wt1000 PCS, Rate, Amt.",
        matchedFields: [],
        missingFields: [...REQUIRED_BILL_FIELDS],
      },
    };
  }

  // Recover "description" if other >=5 bill columns matched and an unmatched "Name" (or similar) token sits left of the first numeric column
  if (!bestHeader.columns.some((c) => c.field === "description") && bestHeader.columns.length >= 5) {
    const firstColX0 = Math.min(...bestHeader.columns.map((c) => c.x0));
    const leftNameToken = bestHeader.unmatchedTokens.find((tok) => {
      const compact = tok.text.toLowerCase().replace(/[^a-z0-9]/g, "");
      return (
        tok.x1 <= firstColX0 + 10 &&
        (compact === "name" ||
          compact === "narne" ||
          /^i?t+e?m?$/.test(compact) ||
          /name$/i.test(compact))
      );
    });
    if (leftNameToken) {
      bestHeader.columns.push({
        field: "description",
        x0: leftNameToken.x0,
        x1: leftNameToken.x1,
        centerX: (leftNameToken.x0 + leftNameToken.x1) / 2,
        centerY: (leftNameToken.y0 + leftNameToken.y1) / 2,
        rawHeader: leftNameToken.text,
      });
    }
  }

  // Recover single-letter "W" header if OCR slightly misread it (e.g. "Wi", "VV", "v")
  // strictly when BOTH "touch" and "fine" are present and an unmatched short token sits between them.
  const hasW = bestHeader.columns.some((c) => c.field === "w");
  if (!hasW) {
    const touchCol = bestHeader.columns.find((c) => c.field === "touch");
    const fineCol = bestHeader.columns.find((c) => c.field === "fine");
    if (touchCol && fineCol && touchCol.x1 < fineCol.x0) {
      const gapToken = bestHeader.unmatchedTokens.find((tok) => {
        const cx = (tok.x0 + tok.x1) / 2;
        return (
          cx > touchCol.x1 &&
          cx < fineCol.x0 &&
          tok.text.replace(/[^a-zA-Z]/g, "").length <= 3 &&
          /^[vwmVWMyYiI\/\\|]+$/.test(tok.text)
        );
      });
      if (gapToken) {
        bestHeader.columns.push({
          field: "w",
          x0: gapToken.x0,
          x1: gapToken.x1,
          centerX: (gapToken.x0 + gapToken.x1) / 2,
          centerY: (gapToken.y0 + gapToken.y1) / 2,
          rawHeader: gapToken.text,
        });
      }
    }
  }

  const matchedFields = bestHeader.columns.map((c) => c.field);
  const missingFields = REQUIRED_BILL_FIELDS.filter(
    (f) => !matchedFields.includes(f)
  );

  // Require at least 3 recognized bill columns so unrelated images are not treated as a bill table
  if (matchedFields.length < 3) {
    const missingNames = missingFields
      .map((f) => FIELD_DISPLAY_LABELS[f])
      .join(", ");
    return {
      result: {
        success: false,
        error: `Required bill item columns were not found in this image. Missing: ${missingNames}.`,
        matchedFields,
        missingFields,
      },
      headerBand: {
        topY: bestHeader.headerTopY,
        bottomY: bestHeader.headerBottomY,
      },
    };
  }

  // Sort detected columns left-to-right and build initial X-boundaries
  const sortedCols = [...bestHeader.columns].sort((a, b) => a.centerX - b.centerX);

  const medianHeaderCy = [...sortedCols]
    .map((c) => c.centerY - wordCloudTilt.slope * (c.centerX - wordCloudTilt.refX))
    .sort((a, b) => a - b)[Math.floor(sortedCols.length / 2)];
  const headerBottomDeskewed = Math.min(
    bestHeader.headerBottomY,
    medianHeaderCy + 14
  );

  // Re-cluster rows below the header using header slope (or word-cloud slope) for tilted photos
  const headerSlope = estimateHeaderSlope(sortedCols);
  const { slope, refX } =
    headerSlope.slope !== 0 ? headerSlope : wordCloudTilt;
  const belowHeaderWords = words.filter((w) => {
    const cx = (w.x0 + w.x1) / 2;
    const cy = (w.y0 + w.y1) / 2;
    const adjustedCy = cy - wordCloudTilt.slope * (cx - wordCloudTilt.refX);
    return adjustedCy > headerBottomDeskewed + 3;
  });

  const dataRows = groupWordsIntoVisualRows(belowHeaderWords, slope, refX);

  // Refine numeric column centerX using actual data token positions when headers are centered/bordered
  // Keep search intervals strictly disjoint from adjacent headers so empty columns never steal neighbor data.
  const refinedCenters = sortedCols.map((col, idx) => {
    if (col.field === "description") return col.centerX;

    const prev = idx > 0 ? sortedCols[idx - 1] : null;
    const next = idx < sortedCols.length - 1 ? sortedCols[idx + 1] : null;

    const prevMid = prev ? (prev.x1 + col.x0) / 2 : 0;
    const nextMid = next ? (col.x1 + next.x0) / 2 : Number.POSITIVE_INFINITY;

    const searchMin = prev ? Math.max(col.x0 - 8, prevMid) : 0;
    const searchMax = next ? Math.min(next.x0 - 8, Math.max(col.x1 + 35, nextMid)) : Number.POSITIVE_INFINITY;

    const sampleCxs: number[] = [];
    for (const row of dataRows.slice(0, 15)) {
      const rowText = row.words.map((w) => w.text).join(" ");
      if (isSummaryOrFooterRow("", rowText)) break;
      for (const w of row.words) {
        const cx = (w.x0 + w.x1) / 2;
        if (cx >= searchMin && cx <= searchMax && cleanSingleNumericToken(w.text) !== "") {
          sampleCxs.push(cx);
        }
      }
    }

    if (sampleCxs.length >= 2) {
      sampleCxs.sort((a, b) => a - b);
      return sampleCxs[Math.floor(sampleCxs.length / 2)];
    }
    return col.centerX;
  });

  type ColumnRange = {
    field: BillItemField;
    minX: number;
    maxX: number;
  };

  const colRanges: ColumnRange[] = sortedCols.map((col, idx) => {
    let minX = 0;
    if (idx === 0) {
      if (col.field === "description") {
        if (bestHeader!.srHeaderX1 !== null) {
          minX = (bestHeader!.srHeaderX1 + col.x0) / 2;
        } else {
          minX = Math.max(0, col.x0 - 105);
        }
      } else {
        // When Item Name is skipped, keep leftmost numeric column bounded near its header x0
        minX = Math.max(0, col.x0 - 45);
      }
    } else {
      const prev = sortedCols[idx - 1];
      if (prev.field === "description") {
        const nextWidth =
          idx + 1 < sortedCols.length
            ? (refinedCenters[idx + 1] - refinedCenters[idx]) * 0.55
            : 60;
        minX = Math.max(
          prev.x0 + 15,
          Math.min((prev.x1 + col.x0) / 2, refinedCenters[idx] - nextWidth)
        );
      } else {
        minX = (refinedCenters[idx - 1] + refinedCenters[idx]) / 2;
      }
    }

    let maxX = Number.POSITIVE_INFINITY;
    if (idx < sortedCols.length - 1) {
      const next = sortedCols[idx + 1];
      if (col.field === "description") {
        const nextWidth =
          idx + 2 < sortedCols.length
            ? (refinedCenters[idx + 2] - refinedCenters[idx + 1]) * 0.55
            : 60;
        maxX = Math.max(
          col.x0 + 15,
          Math.min((col.x1 + next.x0) / 2, refinedCenters[idx + 1] - nextWidth)
        );
      } else {
        maxX = (refinedCenters[idx] + refinedCenters[idx + 1]) / 2;
      }
    }

    return { field: col.field, minX, maxX };
  });
  const extractedItems: ExtractedBillItem[] = [];

  for (let r = 0; r < dataRows.length; r++) {
    const row = dataRows[r];

    const bucket: Record<BillItemField, string[]> = {
      description: [],
      gross: [],
      netWt: [],
      touch: [],
      w: [],
      fine: [],
      wt1000pcs: [],
      rate: [],
      amount: [],
    };

    for (const w of row.words) {
      if (!isWordVisiblyReadable(w)) {
        continue;
      }

      const cx = (w.x0 + w.x1) / 2;

      // Ignore left-hand serial number column tokens (if present)
      if (colRanges[0].minX > 0 && cx < colRanges[0].minX) {
        continue;
      }

      const targetRange = colRanges.find((cr) => cx >= cr.minX && cx < cr.maxX);
      if (targetRange) {
        bucket[targetRange.field].push(w.text);
      }
    }

    let description = bucket.description.join(" ").trim();
    if (bestHeader.srHeaderX1 === null) {
      description = description
        .replace(/^(?:[^\w\s]+\s*|\d{1,3}[.)]?\s+)+/, "")
        .trim();
    }

    const allRowText = row.words.map((w) => w.text).join(" ");
    if (isSummaryOrFooterRow(description, allRowText)) {
      break;
    }

    const item: ExtractedBillItem = {
      description,
      gross: extractNumericFromTokens(bucket.gross),
      netWt: extractNumericFromTokens(bucket.netWt),
      touch: extractNumericFromTokens(bucket.touch),
      w: extractNumericFromTokens(bucket.w),
      fine: extractNumericFromTokens(bucket.fine),
      wt1000pcs: extractNumericFromTokens(bucket.wt1000pcs),
      rate: extractNumericFromTokens(bucket.rate),
      amount: extractNumericFromTokens(bucket.amount),
    };

    const numericFields = [
      item.gross,
      item.netWt,
      item.touch,
      item.w,
      item.fine,
      item.wt1000pcs,
      item.rate,
      item.amount,
    ];
    const numericValuesCount = numericFields.filter((v) => v !== "").length;
    const nonZeroNumericCount = numericFields.filter(
      (v) => v !== "" && parseFloat(v) > 0
    ).length;

    // Require visible non-empty text and readable numeric values so blurry/unreadable rows are not added
    if (!item.description && numericValuesCount < 2) {
      continue;
    }
    if (item.description && numericValuesCount === 0 && extractedItems.length === 0) {
      continue;
    }

    if (item.description && numericValuesCount === 0 && extractedItems.length > 0) {
      const prevRow = dataRows[r - 1];
      const avgH =
        row.words.reduce((s, w) => s + Math.max(1, w.y1 - w.y0), 0) /
        Math.max(1, row.words.length);
      if (prevRow && row.avgCy - prevRow.avgCy <= avgH * 2.5) {
        extractedItems[extractedItems.length - 1].description =
          `${extractedItems[extractedItems.length - 1].description} ${item.description}`.trim();
      }
      continue;
    }

    const hasLegibleDescription = item.description.replace(/[^a-zA-Z0-9]/g, "").length >= 3;
    if (
      nonZeroNumericCount >= 1 &&
      ((hasLegibleDescription && numericValuesCount >= 2) || numericValuesCount >= 3)
    ) {
      extractedItems.push(item);
    }
  }

  if (extractedItems.length === 0) {
    return {
      result: {
        success: false,
        error:
          "Visible bill item text could not be read in this image. No data was added.",
        matchedFields,
        missingFields: [],
      },
      headerBand: {
        topY: bestHeader.headerTopY,
        bottomY: bestHeader.headerBottomY,
      },
    };
  }

  return {
    result: {
      success: true,
      items: extractedItems,
      matchedFields,
      skippedFields: missingFields,
    },
    headerBand: {
      topY: bestHeader.headerTopY,
      bottomY: bestHeader.headerBottomY,
    },
  };
}

/**
 * Pure spatial table parser that operates on OCR words.
 * Only checks the 9 specified bill-item fields and ignores all other bill details.
 */
export function parseBillItemsFromOcrWords(words: OcrWord[]): BillImageParseResult {
  return parseBillItemsWithDiagnostics(words).result;
}

/**
 * Preprocess an uploaded image onto an offscreen canvas:
 * 1) Resize up to ~2000px for crisp dot-matrix/small text,
 * 2) Auto-crop dark top/bottom non-paper background borders (e.g. table/fabric),
 * 3) Percentile contrast normalization (2%..98%) + mild 3x3 sharpening.
 */
async function preprocessImageForOcr(file: File): Promise<HTMLCanvasElement> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Failed to load uploaded image."));
      el.src = objectUrl;
    });

    const maxDim = Math.max(img.naturalWidth, img.naturalHeight);
    let scale = 1;
    if (maxDim < 1800) {
      scale = Math.min(2.2, 2000 / Math.max(1, maxDim));
    } else if (maxDim > 2200) {
      scale = 2200 / maxDim;
    }

    const fullW = Math.max(1, Math.round(img.naturalWidth * scale));
    const fullH = Math.max(1, Math.round(img.naturalHeight * scale));

    const srcCanvas = document.createElement("canvas");
    srcCanvas.width = fullW;
    srcCanvas.height = fullH;
    const srcCtx = srcCanvas.getContext("2d");
    if (!srcCtx) {
      throw new Error("Canvas 2D context is not available.");
    }

    srcCtx.fillStyle = "#ffffff";
    srcCtx.fillRect(0, 0, fullW, fullH);
    srcCtx.imageSmoothingEnabled = true;
    srcCtx.imageSmoothingQuality = "high";
    srcCtx.drawImage(img, 0, 0, fullW, fullH);

    const srcImg = srcCtx.getImageData(0, 0, fullW, fullH);
    const rgba = srcImg.data;
    const gray = new Uint8Array(fullW * fullH);
    for (let i = 0, p = 0; i < rgba.length; i += 4, p++) {
      gray[p] = Math.round(0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2]);
    }

    // Detect bright paper top/bottom boundaries to drop dark patterned borders around receipts
    let topY = 0;
    for (let y = 0; y < fullH; y++) {
      let bright = 0;
      let count = 0;
      for (let x = 0; x < fullW; x += 4) {
        if (gray[y * fullW + x] > 165) bright++;
        count++;
      }
      if (bright / Math.max(1, count) > 0.65) {
        topY = Math.max(0, y - 10);
        break;
      }
    }

    let botY = fullH;
    for (let y = fullH - 1; y > topY; y--) {
      let bright = 0;
      let count = 0;
      for (let x = 0; x < fullW; x += 4) {
        if (gray[y * fullW + x] > 165) bright++;
        count++;
      }
      if (bright / Math.max(1, count) > 0.65) {
        botY = Math.min(fullH, y + 10);
        break;
      }
    }

    if (botY - topY < fullH * 0.25) {
      topY = 0;
      botY = fullH;
    }

    const cropH = botY - topY;
    const hist = new Uint32Array(256);
    for (let y = topY; y < botY; y++) {
      const rowOffset = y * fullW;
      for (let x = 0; x < fullW; x++) {
        hist[gray[rowOffset + x]]++;
      }
    }

    const totalPx = fullW * cropH;
    let accum = 0;
    let p1 = 0;
    let p99 = 255;
    let foundP1 = false;
    for (let i = 0; i < 256; i++) {
      accum += hist[i];
      if (!foundP1 && accum >= totalPx * 0.01) {
        p1 = i;
        foundP1 = true;
      }
      if (accum >= totalPx * 0.99) {
        p99 = i;
        break;
      }
    }

    const range = Math.max(1, p99 - p1);
    const norm = new Uint8Array(fullW * cropH);
    for (let y = 0; y < cropH; y++) {
      const srcOffset = (topY + y) * fullW;
      const dstOffset = y * fullW;
      for (let x = 0; x < fullW; x++) {
        const v = ((gray[srcOffset + x] - p1) / range) * 255;
        norm[dstOffset + x] = v <= 0 ? 0 : v >= 255 ? 255 : Math.round(v);
      }
    }

    // Write 3x3 Gaussian unsharp-masked grayscale back to output canvas
    const outCanvas = document.createElement("canvas");
    outCanvas.width = fullW;
    outCanvas.height = cropH;
    const outCtx = outCanvas.getContext("2d");
    if (!outCtx) {
      throw new Error("Canvas 2D context is not available.");
    }

    const outImg = outCtx.createImageData(fullW, cropH);
    const outRgba = outImg.data;
    for (let y = 0; y < cropH; y++) {
      for (let x = 0; x < fullW; x++) {
        const idx = y * fullW + x;
        let val = norm[idx];
        if (x > 0 && x < fullW - 1 && y > 0 && y < cropH - 1) {
          const blur =
            (norm[idx - fullW - 1] +
              2 * norm[idx - fullW] +
              norm[idx - fullW + 1] +
              2 * norm[idx - 1] +
              4 * norm[idx] +
              2 * norm[idx + 1] +
              norm[idx + fullW - 1] +
              2 * norm[idx + fullW] +
              norm[idx + fullW + 1]) /
            16;
          const sharpVal = norm[idx] + 0.85 * (norm[idx] - blur);
          val = sharpVal <= 0 ? 0 : sharpVal >= 255 ? 255 : Math.round(sharpVal);
        }
        const rgbaIdx = idx * 4;
        outRgba[rgbaIdx] = val;
        outRgba[rgbaIdx + 1] = val;
        outRgba[rgbaIdx + 2] = val;
        outRgba[rgbaIdx + 3] = 255;
      }
    }

    outCtx.putImageData(outImg, 0, 0);
    return outCanvas;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

type ProgressCallback = (status: string, progress: number) => void;

let cachedWorkerPromise: Promise<import("tesseract.js").Worker> | null = null;
let activeProgressCallback: ProgressCallback | null = null;

async function getOcrWorker(): Promise<import("tesseract.js").Worker> {
  if (!cachedWorkerPromise) {
    cachedWorkerPromise = (async () => {
      const { createWorker, OEM } = await import("tesseract.js");

      const initPromise = createWorker("eng", OEM.LSTM_ONLY, {
        workerPath: "/tesseract/worker.min.js",
        corePath: "/tesseract",
        langPath: "/tesseract",
        workerBlobURL: false,
        logger: (msg) => {
          if (activeProgressCallback && typeof msg.progress === "number") {
            activeProgressCallback(msg.status || "scanning", msg.progress);
          }
        },
        errorHandler: (err) => {
          console.error("OCR worker error:", err);
        },
      });

      const timeoutPromise = new Promise<never>((_, reject) => {
        setTimeout(() => {
          reject(new Error("OCR engine initialization timed out."));
        }, 25000);
      });

      return await Promise.race([initPromise, timeoutPromise]);
    })().catch((err) => {
      cachedWorkerPromise = null;
      throw err;
    });
  }

  return cachedWorkerPromise;
}

function extractWordsFromBlocks(
  blocks: import("tesseract.js").Block[] | null
): OcrWord[] {
  const words: OcrWord[] = [];
  for (const block of blocks || []) {
    for (const paragraph of block.paragraphs || []) {
      for (const line of paragraph.lines || []) {
        for (const word of line.words || []) {
          words.push({
            text: word.text,
            x0: word.bbox.x0,
            y0: word.bbox.y0,
            x1: word.bbox.x1,
            y1: word.bbox.y1,
            confidence: word.confidence,
          });
        }
      }
    }
  }
  return words;
}

/**
 * Run client-side OCR on the uploaded bill image and extract only the 9 bill-item columns.
 */
export async function extractBillItemsFromImage(
  file: File,
  onProgress?: ProgressCallback
): Promise<BillImageParseResult> {
  if (!file.type.startsWith("image/")) {
    return {
      success: false,
      error: "Please upload a valid image file (PNG, JPG, WEBP, etc.).",
      matchedFields: [],
      missingFields: [...REQUIRED_BILL_FIELDS],
    };
  }

  activeProgressCallback = onProgress || null;
  onProgress?.("preparing image", 0.05);

  try {
    const [{ PSM }, canvas, worker] = await Promise.all([
      import("tesseract.js"),
      preprocessImageForOcr(file),
      getOcrWorker(),
    ]);

    const runWithPsm = async (
      targetCanvas: HTMLCanvasElement,
      psm: import("tesseract.js").PSM
    ) => {
      await worker.setParameters({
        tessedit_pageseg_mode: psm,
        preserve_interword_spaces: "1",
      });

      const recognizePromise = worker.recognize(
        targetCanvas,
        {},
        { text: true, blocks: true }
      );

      const timeoutPromise = new Promise<never>((_, reject) => {
        setTimeout(() => {
          reject(
            new Error(
              "Image scan timed out. Please try a clearer or cropped image."
            )
          );
        }, 30000);
      });

      const result = await Promise.race([recognizePromise, timeoutPromise]);
      const words = extractWordsFromBlocks(result.data.blocks);
      return { words, diag: parseBillItemsWithDiagnostics(words) };
    };

    // Pass 1: SINGLE_BLOCK works reliably on receipts & tables with patterned/lined backgrounds
    const pass1 = await runWithPsm(canvas, PSM.SINGLE_BLOCK);
    if (pass1.diag.result.success && pass1.diag.result.skippedFields.length === 0) {
      return pass1.diag.result;
    }

    let bestResult = pass1.diag.result;

    // Pass 1b: If some columns matched (>= 5) but others were missed, re-OCR just the header strip
    // at 2x zoom to recover blurred/border-touched headers like "Item Name" or "Wt1000 PCS"
    if (
      pass1.diag.result.matchedFields.length >= 5 &&
      pass1.diag.headerBand
    ) {
      const padY = 26;
      const stripTop = Math.max(0, Math.floor(pass1.diag.headerBand.topY - padY));
      const stripBottom = Math.min(
        canvas.height,
        Math.ceil(pass1.diag.headerBand.bottomY + padY)
      );
      const stripH = stripBottom - stripTop;
      if (stripH > 12) {
        const stripCanvas = document.createElement("canvas");
        stripCanvas.width = canvas.width * 2;
        stripCanvas.height = stripH * 2;
        const sCtx = stripCanvas.getContext("2d");
        if (sCtx) {
          sCtx.fillStyle = "#ffffff";
          sCtx.fillRect(0, 0, stripCanvas.width, stripCanvas.height);
          sCtx.imageSmoothingEnabled = true;
          sCtx.imageSmoothingQuality = "high";
          sCtx.drawImage(
            canvas,
            0,
            stripTop,
            canvas.width,
            stripH,
            0,
            0,
            stripCanvas.width,
            stripCanvas.height
          );

          const stripPass = await runWithPsm(stripCanvas, PSM.SINGLE_BLOCK);
          const remappedHeaderWords: OcrWord[] = stripPass.words.map((w) => ({
            text: w.text,
            x0: w.x0 / 2,
            y0: stripTop + w.y0 / 2,
            x1: w.x1 / 2,
            y1: stripTop + w.y1 / 2,
            confidence: w.confidence,
          }));

          const origBelowStrip = pass1.words.filter((w) => {
            const cy = (w.y0 + w.y1) / 2;
            return cy > pass1.diag.headerBand!.bottomY + 6;
          });
          const mergedDiag = parseBillItemsWithDiagnostics([
            ...remappedHeaderWords,
            ...origBelowStrip,
          ]);
          if (mergedDiag.result.success) {
            if (mergedDiag.result.skippedFields.length === 0) {
              return mergedDiag.result;
            }
            if (
              !bestResult.success ||
              mergedDiag.result.matchedFields.length > bestResult.matchedFields.length
            ) {
              bestResult = mergedDiag.result;
            }
          }
        }
      }
    }

    if (bestResult.success) {
      return bestResult;
    }

    // Pass 2: Fallback to AUTO if SINGLE_BLOCK missed columns on a complex multi-section page
    const pass2 = await runWithPsm(canvas, PSM.AUTO);
    if (pass2.diag.result.success) {
      return pass2.diag.result;
    }

    return bestResult.matchedFields.length >= pass2.diag.result.matchedFields.length
      ? bestResult
      : pass2.diag.result;
  } finally {
    activeProgressCallback = null;
  }
}
