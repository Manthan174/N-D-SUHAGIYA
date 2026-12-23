"use client";

import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import { useLanguage } from "@/lib/LanguageContext";
import {
  Factory,
  Plus,
  Trash2,
  Edit2,
  Search,
  ChevronDown,
  FileText,
  Calendar,
  IndianRupee,
  Weight,
  Loader2,
  CheckCircle2,
  Eye,
  X,
  Download,
  History,
  Receipt,
  Building2,
  Phone,
  MapPin,
  Upload,
  AlertCircle,
  Image as ImageIcon,
  ArrowLeft
} from "lucide-react";
import { extractBillItemsFromImage, FIELD_DISPLAY_LABELS } from "@/lib/billImageParser";
import { generateManufacturerBillPDF } from "@/lib/pdfGenerator";
import SuccessPopupModal, { type SuccessPopupData } from "@/components/SuccessPopupModal";
import {
  subscribeToManufacturers,
  subscribeToManufacturerBills,
  subscribeToManufacturerPayments,
  addManufacturerBillToDB,
  updateManufacturerBillInDB,
  deleteManufacturerBillFromDB,
  compareRecordsNewestFirst
} from "@/lib/db";

const WhatsAppIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} xmlns="http://www.w3.org/2000/svg">
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
  </svg>
);

// Searchable Select Component for Manufacturer selection
function SearchableSelect({
  options,
  value,
  onChange,
  placeholder
}: {
  options: { id: string; name: string; companyName?: string; mobile?: string }[];
  value: string;
  onChange: (val: string) => void;
  placeholder: string;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filteredOptions = options.filter(
    opt =>
      opt.name.toLowerCase().includes(search.toLowerCase()) ||
      (opt.companyName && opt.companyName.toLowerCase().includes(search.toLowerCase())) ||
      (opt.mobile && opt.mobile.includes(search))
  );

  return (
    <div className="relative" ref={dropdownRef}>
      <div
        onClick={() => setIsOpen(!isOpen)}
        className="w-full px-4 py-3 text-sm border border-stone-200 rounded-xl bg-stone-50/50 hover:bg-stone-50 cursor-pointer flex justify-between items-center transition-colors"
      >
        <span className={value ? "text-stone-900 font-medium" : "text-stone-400"}>
          {value || placeholder}
        </span>
        <ChevronDown className={`w-4 h-4 text-stone-400 transition-transform ${isOpen ? "rotate-180" : ""}`} />
      </div>

      {isOpen && (
        <div className="absolute top-full left-0 right-0 z-[70] mt-2 bg-white border border-stone-200 rounded-xl shadow-xl overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="p-2 border-b border-stone-100 bg-stone-50/50">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
              <input
                autoFocus
                type="text"
                className="w-full pl-9 pr-4 py-2 text-sm bg-white border border-stone-200 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
                placeholder="Search manufacturer by name, company, or mobile..."
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>
          </div>
          <div className="max-h-60 overflow-y-auto p-1">
            {filteredOptions.map((opt) => (
              <div
                key={opt.id}
                onClick={() => {
                  onChange(opt.name);
                  setIsOpen(false);
                  setSearch("");
                }}
                className="px-3 py-2.5 hover:bg-amber-50 hover:text-amber-700 cursor-pointer text-sm rounded-lg transition-colors flex justify-between items-center"
              >
                <div>
                  <div className="font-semibold text-stone-800">{opt.name}</div>
                  {opt.companyName && (
                    <div className="text-xs text-stone-500">{opt.companyName}</div>
                  )}
                </div>
                {opt.mobile && (
                  <span className="text-xs font-mono text-stone-400 bg-stone-100 px-2 py-0.5 rounded">
                    {opt.mobile}
                  </span>
                )}
              </div>
            ))}
            {filteredOptions.length === 0 && (
              <div className="px-4 py-4 text-sm text-stone-500 text-center">
                No matching manufacturer found
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

type BillItem = {
  id: string;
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

const roundHalfUp = (val: number): number => {
  if (!Number.isFinite(val)) return 0;
  return Math.round(Number(val.toFixed(6)));
};

const formatRoundedWhole = (val: string): string => {
  if (!val || val.trim() === "") return "";
  const parsed = parseFloat(val);
  if (!Number.isFinite(parsed)) return "";
  return roundHalfUp(parsed).toString();
};

const createEmptyDraftItem = (): Omit<BillItem, "id"> => ({
  description: "",
  gross: "",
  netWt: "",
  touch: "",
  w: "",
  fine: "",
  wt1000pcs: "",
  rate: "",
  amount: "",
});

type ManufacturerBillRecord = {
  id: string;
  billNo: string;
  date: string;
  manufacturerName: string;
  items: BillItem[];
  totalWeight: string;
  totalSilverFine: string;
  grossAmount: string;
  labourCharges: string;
  discount: string;
  netAmount: string;
  paymentStatus: "Unpaid" | "Partial" | "Paid";
  remarks: string;
  createdAt?: string;
};

export default function AddManufacturerBillPage() {
  const { t } = useLanguage();

  // Data states
  const [manufacturers, setManufacturers] = useState<any[]>([]);
  const [bills, setBills] = useState<ManufacturerBillRecord[]>([]);
  const [paymentsHistory, setPaymentsHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Form states
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedManufacturer, setSelectedManufacturer] = useState("");
  const [billNo, setBillNo] = useState("");
  const [billDate, setBillDate] = useState(new Date().toISOString().split("T")[0]);
  const [draftItem, setDraftItem] = useState<Omit<BillItem, "id">>(createEmptyDraftItem);
  const [originalFine, setOriginalFine] = useState("");
  const [originalAmount, setOriginalAmount] = useState("");
  const [items, setItems] = useState<BillItem[]>([]);
  const [labourCharges, setLabourCharges] = useState("");
  const [discount, setDiscount] = useState("");
  const [paymentStatus, setPaymentStatus] = useState<"Unpaid" | "Partial" | "Paid">("Unpaid");
  const [remarks, setRemarks] = useState("");
  const [previousAmount, setPreviousAmount] = useState("");
  const [previousSilver, setPreviousSilver] = useState("");

  const [mfrCompany, setMfrCompany] = useState("");
  const [mfrMobile, setMfrMobile] = useState("");
  const [mfrAddress, setMfrAddress] = useState("");
  const [itemLanguage, setItemLanguage] = useState<"english" | "gujarati">("english");

  // Search & Filter state for History
  const [searchQuery, setSearchQuery] = useState("");
  const [viewingBill, setViewingBill] = useState<ManufacturerBillRecord | null>(null);
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [successPopup, setSuccessPopup] = useState<SuccessPopupData | null>(null);

  // Image Upload & Bill Item Extraction states
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [scanningImage, setScanningImage] = useState(false);
  const [scanProgress, setScanProgress] = useState<number>(0);
  const [uploadedImagePreview, setUploadedImagePreview] = useState<string | null>(null);
  const [showImagePreviewModal, setShowImagePreviewModal] = useState(false);
  const [imageScanStatus, setImageScanStatus] = useState<{
    type: "success" | "error";
    message: string;
    addedCount?: number;
  } | null>(null);

  useEffect(() => {
    return () => {
      if (uploadedImagePreview) {
        URL.revokeObjectURL(uploadedImagePreview);
      }
    };
  }, [uploadedImagePreview]);

  useEffect(() => {
    return () => {
      if (pdfPreviewUrl && pdfPreviewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(pdfPreviewUrl);
      }
    };
  }, [pdfPreviewUrl]);

  // Subscribe to Manufacturers & Bills
  useEffect(() => {
    const unsubMfrs = subscribeToManufacturers((data) => {
      setManufacturers(data);
    });

    const unsubBills = subscribeToManufacturerBills((data) => {
      setBills(data as ManufacturerBillRecord[]);
      setLoading(false);
    });

    const unsubPayments = subscribeToManufacturerPayments((data) => {
      setPaymentsHistory(data);
    });

    return () => {
      unsubMfrs();
      unsubBills();
      unsubPayments();
    };
  }, []);

  // Auto-fill outstanding balances for selected manufacturer
  useEffect(() => {
    if (!selectedManufacturer) {
      setMfrCompany("");
      setMfrMobile("");
      setMfrAddress("");
      setPreviousAmount("");
      setPreviousSilver("");
      return;
    }

    // 1. Get initial balance
    const mfr = manufacturers.find((m) => m.name === selectedManufacturer);
    if (mfr) {
      setMfrCompany(mfr.companyName || "");
      setMfrMobile(mfr.mobile || "");
      setMfrAddress(mfr.address || "");
    }
    
    let outAmount = parseFloat(mfr?.payAmount || "0");
    let outSilver = parseFloat(mfr?.payFine || "0");

    // 2. Add all bill amounts
    const mfrBills = bills.filter(b => b.manufacturerName === selectedManufacturer);
    mfrBills.forEach(bill => {
      outAmount += parseFloat(bill.netAmount || bill.grossAmount || "0");
      outSilver += parseFloat(bill.totalSilverFine || "0");
    });

    // 3. Subtract all paid amounts
    const mfrPayments = paymentsHistory.filter(h => h.manufacturerName === selectedManufacturer);
    mfrPayments.forEach(pay => {
      outAmount -= (parseFloat(pay.amount || "0") + parseFloat(pay.notPayableAmount || "0"));
      outSilver -= parseFloat(pay.silverKg || "0");
    });

    setPreviousAmount(roundHalfUp(outAmount).toString());
    setPreviousSilver(roundHalfUp(outSilver).toString());
  }, [selectedManufacturer, manufacturers, bills, paymentsHistory]);

  // Selected manufacturer detail
  const currentMfr = manufacturers.find((m) => m.name === selectedManufacturer);

  // Draft input row handler:
  // - Gross auto-fills Net Wt
  // - Fine = roundHalfUp(Net Wt * (Touch + W) / 100) when Touch or W is provided
  // - Amount = roundHalfUp((Net Wt / 1000) * Rate)
  const handleDraftChange = (field: keyof Omit<BillItem, "id">, val: string) => {
    if (field === "fine") {
      setOriginalFine("");
    }
    if (field === "amount") {
      setOriginalAmount("");
    }

    if (
      field === "gross" ||
      field === "netWt" ||
      field === "touch" ||
      field === "w" ||
      field === "rate"
    ) {
      const nextNetStr = field === "gross" ? val : field === "netWt" ? val : draftItem.netWt;
      const nextTouchStr = field === "touch" ? val : draftItem.touch;
      const nextWStr = field === "w" ? val : draftItem.w;
      const nextRateStr = field === "rate" ? val : draftItem.rate;

      const net = parseFloat(nextNetStr) || 0;
      const hasPurityInput = nextTouchStr.trim() !== "" || nextWStr.trim() !== "";
      const t = nextTouchStr.trim() === "" ? 0 : parseFloat(nextTouchStr) || 0;
      const wVal = parseFloat(nextWStr) || 0;
      const r = parseFloat(nextRateStr) || 0;

      if (net > 0 && hasPurityInput) {
        const rawFine = (net * (t + wVal)) / 100;
        const roundedFine = roundHalfUp(rawFine);
        setOriginalFine(
          Math.abs(rawFine - roundedFine) > 1e-6
            ? Number(rawFine.toFixed(3)).toString()
            : ""
        );
      } else {
        setOriginalFine("");
      }

      if (net > 0 && r > 0) {
        const rawAmount = (net / 1000) * r;
        const roundedAmount = roundHalfUp(rawAmount);
        setOriginalAmount(
          Math.abs(rawAmount - roundedAmount) > 1e-6
            ? Number(rawAmount.toFixed(2)).toString()
            : ""
        );
      } else {
        setOriginalAmount("");
      }
    }

    setDraftItem((prev) => {
      const updated = { ...prev, [field]: val };

      if (field === "gross") {
        updated.netWt = val;
      }

      if (
        field === "gross" ||
        field === "netWt" ||
        field === "touch" ||
        field === "w" ||
        field === "rate"
      ) {
        const net = parseFloat(updated.netWt) || 0;
        const hasPurityInput = updated.touch.trim() !== "" || updated.w.trim() !== "";
        const t = updated.touch.trim() === "" ? 0 : parseFloat(updated.touch) || 0;
        const wVal = parseFloat(updated.w) || 0;
        const r = parseFloat(updated.rate) || 0;

        if (net > 0 && hasPurityInput) {
          updated.fine = roundHalfUp((net * (t + wVal)) / 100).toString();
        } else if (updated.netWt === "" || !hasPurityInput) {
          updated.fine = "";
        }

        if (net > 0 && r > 0) {
          updated.amount = roundHalfUp((net / 1000) * r).toString();
        } else if (updated.netWt === "" || updated.rate === "") {
          updated.amount = "";
        }
      }

      return updated;
    });
  };

  const clearDraftInputs = () => {
    setDraftItem(createEmptyDraftItem());
    setOriginalFine("");
    setOriginalAmount("");
  };

  const focusNextInput = (e: React.KeyboardEvent, nextId: string) => {
    if (e.key === "Enter") {
      e.preventDefault();
      document.getElementById(nextId)?.focus();
    }
  };

  const handleAddItem = () => {
    const hasContent =
      draftItem.description.trim() !== "" ||
      draftItem.gross !== "" ||
      draftItem.netWt !== "" ||
      draftItem.fine !== "" ||
      draftItem.amount !== "";

    if (!hasContent) {
      document.getElementById("mfrInputDescription")?.focus();
      return;
    }

    const newItem: BillItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      ...draftItem,
      description: draftItem.description.trim() || "Item",
      fine: formatRoundedWhole(draftItem.fine),
      amount: formatRoundedWhole(draftItem.amount),
    };

    setItems((prev) => [...prev, newItem]);
    clearDraftInputs();
    document.getElementById("mfrInputDescription")?.focus();
  };

  const handleEditAddedItem = (idx: number) => {
    const target = items[idx];
    if (!target) return;
    setDraftItem({
      description: target.description,
      gross: target.gross,
      netWt: target.netWt,
      touch: target.touch,
      w: target.w,
      fine: target.fine,
      wt1000pcs: target.wt1000pcs,
      rate: target.rate,
      amount: target.amount,
    });
    setItems((prev) => prev.filter((_, i) => i !== idx));
    setOriginalFine("");
    setOriginalAmount("");
    document.getElementById("mfrInputDescription")?.focus();
  };

  const removeItemRow = (id: string) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
  };

  // Calculations
  const calculatedTotalWeight = Number(
    items
      .reduce((sum, item) => sum + (parseFloat(item.netWt || item.gross) || 0), 0)
      .toFixed(3)
  ).toString();

  const calculatedTotalSilverFine = roundHalfUp(
    items.reduce((sum, item) => sum + (parseFloat(item.fine) || 0), 0)
  ).toString();

  const calculatedGrossAmount = items
    .reduce((sum, item) => sum + (parseFloat(item.amount) || 0), 0);

  const labourVal = parseFloat(labourCharges) || 0;
  const discountVal = parseFloat(discount) || 0;
  const calculatedNetAmount = roundHalfUp(
    Math.max(0, calculatedGrossAmount + labourVal - discountVal)
  ).toString();

  // Reset Form
  const resetForm = () => {
    setEditingId(null);
    setSelectedManufacturer("");
    setBillNo("");
    setBillDate(new Date().toISOString().split("T")[0]);
    setDraftItem(createEmptyDraftItem());
    setOriginalFine("");
    setOriginalAmount("");
    setItems([]);
    setLabourCharges("");
    setDiscount("");
    setPaymentStatus("Unpaid");
    setRemarks("");
    setImageScanStatus(null);
    setUploadedImagePreview(null);
    setShowImagePreviewModal(false);
  };

  // Upload & Parse Bill Items from Image (strictly checks only the 9 item columns)
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const nextPreviewUrl = URL.createObjectURL(file);
    setUploadedImagePreview(nextPreviewUrl);
    setImageScanStatus(null);
    setScanProgress(0);
    setScanningImage(true);

    if (showHistory) {
      setShowHistory(false);
    }

    try {
      const result = await extractBillItemsFromImage(file, (_status, progress) => {
        setScanProgress(Math.round(progress * 100));
      });

      if (!result.success) {
        setImageScanStatus({
          type: "error",
          message: result.error,
        });
        return;
      }

      const timestamp = Date.now();
      const mappedItems: BillItem[] = result.items.map((item, idx) => ({
        id: `${timestamp}-${idx}`,
        description: item.description,
        gross: item.gross,
        netWt: item.netWt,
        touch: item.touch,
        w: item.w,
        fine: formatRoundedWhole(item.fine),
        wt1000pcs: item.wt1000pcs,
        rate: item.rate,
        amount: formatRoundedWhole(item.amount),
      }));

      setItems((prevItems) => [...prevItems, ...mappedItems]);

      const skippedNote =
        result.skippedFields.length > 0
          ? ` (Skipped missing: ${result.skippedFields
              .map((f) => FIELD_DISPLAY_LABELS[f])
              .join(", ")})`
          : "";

      setImageScanStatus({
        type: "success",
        message: `${mappedItems.length} bill item${mappedItems.length === 1 ? "" : "s"} extracted from the image and added to Bill Items.${skippedNote}`,
        addedCount: mappedItems.length,
      });
    } catch (err) {
      console.error("Error scanning bill image:", err);
      setImageScanStatus({
        type: "error",
        message: "Failed to scan the uploaded image. Please try again with a clearer image.",
      });
    } finally {
      setScanningImage(false);
    }
  };

  // Save Bill
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedManufacturer) {
      alert("Please select a manufacturer");
      return;
    }

    if (!billNo.trim()) {
      alert("Please enter a valid bill number");
      return;
    }

    const hasDraftContent =
      draftItem.description.trim() !== "" ||
      draftItem.gross !== "" ||
      draftItem.netWt !== "" ||
      draftItem.fine !== "" ||
      draftItem.amount !== "";

    const itemsToSave =
      items.length > 0
        ? items
        : hasDraftContent
        ? [{ id: Date.now().toString(), ...draftItem }]
        : [];

    if (itemsToSave.length === 0) {
      alert("Please add at least one bill item");
      return;
    }

    setSaving(true);

    const saveTotalWeight = Number(
      itemsToSave
        .reduce((sum, item) => sum + (parseFloat(item.netWt || item.gross) || 0), 0)
        .toFixed(3)
    ).toString();
    const saveTotalFine = roundHalfUp(
      itemsToSave.reduce((sum, item) => sum + (parseFloat(item.fine) || 0), 0)
    ).toString();
    const saveGrossAmount = itemsToSave
      .reduce((sum, item) => sum + (parseFloat(item.amount) || 0), 0);
    const saveNetAmount = roundHalfUp(
      Math.max(0, saveGrossAmount + labourVal - discountVal)
    ).toString();

    const billData: Omit<ManufacturerBillRecord, "id"> = {
      billNo: billNo.trim(),
      date: billDate,
      manufacturerName: selectedManufacturer,
      items: itemsToSave.map(i => ({
        id: i.id,
        description: i.description.trim() || "",
        gross: i.gross || "",
        netWt: i.netWt || "",
        touch: i.touch || "",
        w: i.w || "",
        fine: formatRoundedWhole(i.fine),
        wt1000pcs: i.wt1000pcs || "",
        rate: i.rate || "",
        amount: formatRoundedWhole(i.amount)
      })),
      totalWeight: saveTotalWeight,
      totalSilverFine: saveTotalFine,
      grossAmount: roundHalfUp(saveGrossAmount).toString(),
      labourCharges: labourCharges || "0",
      discount: discount || "0",
      netAmount: saveNetAmount,
      paymentStatus,
      remarks: remarks.trim()
    };

    const wasEditing = Boolean(editingId);
    try {
      if (editingId) {
        await updateManufacturerBillInDB(editingId, billData);
      } else {
        await addManufacturerBillToDB(billData);
      }
      resetForm();
      setShowHistory(true);
      setSuccessPopup({
        title: wasEditing ? "Bill Updated Successfully!" : "Bill Submitted Successfully!",
        subtitle: wasEditing
          ? "Manufacturer bill has been updated in history."
          : "Manufacturer bill has been added to history.",
        details: [
          { label: "Bill No", value: `#${billData.billNo}` },
          { label: "Manufacturer", value: billData.manufacturerName },
          { label: "Date", value: billData.date },
          { label: "Items", value: `${billData.items.length}` },
          { label: "Total Fine", value: `${billData.totalSilverFine} g`, highlight: true },
          { label: "Net Amount", value: `₹${Number(billData.netAmount).toLocaleString("en-IN")}`, highlight: true },
          { label: "Payment Status", value: billData.paymentStatus },
        ],
      });
    } catch (err) {
      console.error("Error saving bill:", err);
      alert("Failed to save bill. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  // Edit Bill
  const handleEditBill = (bill: ManufacturerBillRecord) => {
    setEditingId(bill.id);
    setSelectedManufacturer(bill.manufacturerName);
    setBillNo(bill.billNo);
    setBillDate(bill.date);
    setDraftItem(createEmptyDraftItem());
    setOriginalFine("");
    setOriginalAmount("");
    setItems(bill.items && bill.items.length > 0 ? bill.items : []);
    setLabourCharges((bill.labourCharges === "0.00" || bill.labourCharges === "0") ? "" : bill.labourCharges);
    setDiscount((bill.discount === "0.00" || bill.discount === "0") ? "" : bill.discount);
    setPaymentStatus(bill.paymentStatus || "Unpaid");
    setRemarks(bill.remarks || "");
    setShowHistory(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Delete Bill
  const handleDeleteBill = async (id: string) => {
    if (confirm("Are you sure you want to delete this manufacturer bill?")) {
      const targetBill = bills.find((b) => b.id === id);
      try {
        await deleteManufacturerBillFromDB(id);
        setSuccessPopup({
          title: "Bill Deleted Successfully!",
          subtitle: "Manufacturer bill has been removed from history.",
          details: [
            { label: "Bill No", value: `#${targetBill?.billNo || "-"}` },
            { label: "Manufacturer", value: targetBill?.manufacturerName || "-" },
            { label: "Date", value: targetBill?.date || "-" },
            { label: "Net Amount", value: `₹${roundHalfUp(parseFloat(targetBill?.netAmount || "0")).toLocaleString("en-IN")}`, highlight: true },
          ],
        });
      } catch (err) {
        console.error("Error deleting bill:", err);
        alert("Failed to delete bill.");
      }
    }
  };

  const buildManufacturerBillPdfData = (bill: ManufacturerBillRecord) => {
    const mfr = manufacturers.find((m) => m.name === bill.manufacturerName);
    const mobile = mfr?.mobile || "";
    const address = mfr?.address || "";
    const phone = mobile.replace(/\D/g, "");
    const formattedPhone = phone.length === 10 ? `91${phone}` : phone;

    const totalAmountNum = roundHalfUp(parseFloat(bill.netAmount || bill.grossAmount || "0"));
    const totalFineNum = roundHalfUp(parseFloat(bill.totalSilverFine || "0"));

    // Calculate manufacturer total outstanding balances across profile, bills, and payments
    let outAmount = parseFloat(mfr?.payAmount || "0");
    let outSilver = parseFloat(mfr?.payFine || "0");

    bills
      .filter((b) => b.manufacturerName === bill.manufacturerName)
      .forEach((b) => {
        outAmount += parseFloat(b.netAmount || b.grossAmount || "0");
        outSilver += parseFloat(b.totalSilverFine || "0");
      });

    paymentsHistory
      .filter((h) => h.manufacturerName === bill.manufacturerName)
      .forEach((pay) => {
        outAmount -= parseFloat(pay.amount || "0") + parseFloat(pay.notPayableAmount || "0");
        outSilver -= parseFloat(pay.silverKg || "0");
      });

    return {
      formattedPhone,
      totalAmountNum,
      totalFineNum,
      outAmountStr: roundHalfUp(outAmount).toString(),
      outSilverStr: roundHalfUp(outSilver).toString(),
      pdfPayload: {
        ...bill,
        mobile,
        address,
        previousAmount: roundHalfUp(outAmount - totalAmountNum).toString(),
        previousSilver: roundHalfUp(outSilver - totalFineNum).toString(),
      },
    };
  };

  const closePdfPreview = () => {
    if (pdfPreviewUrl && pdfPreviewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(pdfPreviewUrl);
    }
    setPdfPreviewUrl(null);
    setViewingBill(null);
  };

  // Preview Bill PDF in modal when clicking View icon in history
  const handleViewBillPdf = async (bill: ManufacturerBillRecord) => {
    const { pdfPayload } = buildManufacturerBillPdfData(bill);
    const blobUrl = await generateManufacturerBillPDF(pdfPayload, "bloburl");
    if (blobUrl) {
      if (pdfPreviewUrl && pdfPreviewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(pdfPreviewUrl);
      }
      setViewingBill(bill);
      setPdfPreviewUrl(blobUrl.toString());
    }
  };

  const handleDownloadBillPdf = async (bill: ManufacturerBillRecord) => {
    const { pdfPayload } = buildManufacturerBillPdfData(bill);
    await generateManufacturerBillPDF(pdfPayload, "download");
  };

  // Share Bill PDF via WhatsApp (same flow as Billing page)
  const handleWhatsApp = async (bill: ManufacturerBillRecord) => {
    const {
      formattedPhone,
      totalAmountNum,
      totalFineNum,
      outAmountStr,
      outSilverStr,
      pdfPayload,
    } = buildManufacturerBillPdfData(bill);

    const text = `Hello ${bill.manufacturerName},\n\nPlease find your bill (No. ${bill.billNo || "-"}) attached.\n\n🔵 Amount: ₹${totalAmountNum}\n🔵 Fine: ${totalFineNum} g\n\n🔴 Total Outstanding Amount: ₹${outAmountStr}\n🔴 Total Outstanding Fine: ${outSilverStr} g\n\nThank you!\nvia N D Suhagiya`;

    const pdfBlob = await generateManufacturerBillPDF(pdfPayload, "blob");
    const safeMfrName = (bill.manufacturerName || "Unknown").replace(/[^a-zA-Z0-9]/g, "_");
    const safeBillNumber = (bill.billNo || "New").replace(/[^a-zA-Z0-9]/g, "_");
    const file = new File([pdfBlob as Blob], `${safeMfrName}_${safeBillNumber}.pdf`, {
      type: "application/pdf",
    });

    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({
          title: `Bill ${bill.billNo || ""}`,
          text,
          files: [file],
        });
        return;
      } catch (error) {
        console.error("Error sharing:", error);
      }
    }

    await generateManufacturerBillPDF(pdfPayload, "download");
    const waUrl = `https://wa.me/${formattedPhone}?text=${encodeURIComponent(text)}`;
    window.open(waUrl, "_blank");
  };

  // Filtered Bills for History (newest added first, then previous bills)
  const filteredBills = bills
    .filter(
      (b) =>
        b.manufacturerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        b.billNo.toLowerCase().includes(searchQuery.toLowerCase()) ||
        b.date.includes(searchQuery)
    )
    .sort(compareRecordsNewestFirst);

  const tH = itemLanguage === "gujarati" ? {
    Description: "વિગત",
    Gross: "ગ્રોસ (g)",
    NetWt: "નેટ વજન (g)",
    Touch: "ટચ",
    W: "ઘટ",
    Fine: "ફાઇન",
    Wt1000pcs: "૧૦૦૦ નંગનું વજન",
    Rate: "ભાવ/કિલો",
    Amount: "રકમ",
    Action: "ક્રિયા"
  } : {
    Description: "Description",
    Gross: "Gross (g)",
    NetWt: "Net Wt (g)",
    Touch: "Touch",
    W: "W",
    Fine: "Fine",
    Wt1000pcs: "Wt/1000 pcs",
    Rate: "Rate (/kg)",
    Amount: "Amt",
    Action: "Action"
  };

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-stone-200 pb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-stone-900 flex items-center gap-3">
            <IndianRupee className="w-8 h-8 text-amber-500" />
            Add Manufacturer Bill
          </h1>
          <p className="text-sm text-stone-500 mt-1">
            Record new purchase bills and stock entries from manufacturers
          </p>
        </div>

        <div className="flex items-center gap-3">
          <input
            ref={imageInputRef}
            type="file"
            accept="image/*"
            onChange={handleImageUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => imageInputRef.current?.click()}
            disabled={scanningImage}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-amber-500 hover:bg-amber-600 disabled:opacity-60 text-white font-bold rounded-xl transition-colors shadow-sm"
          >
            {scanningImage ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Scanning{scanProgress > 0 ? ` (${scanProgress}%)` : "..."}
              </>
            ) : (
              <>
                <Upload className="w-4 h-4" />
                Upload Image
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowHistory(!showHistory)}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold rounded-xl transition-colors shadow-sm"
          >
            {showHistory ? (
              <>
                <ArrowLeft className="w-4 h-4" />
                Back to Create
              </>
            ) : (
              <>
                <History className="w-4 h-4" />
                View History
              </>
            )}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="px-4 py-2.5 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-xl text-sm font-medium transition-all"
            >
              Cancel Editing
            </button>
          )}
        </div>
      </div>

      {/* Form Container */}
      {!showHistory && (
        <form onSubmit={handleSubmit} className="space-y-6">
        {/* Top Info Card: Manufacturer & Bill Details */}
        <div className="bg-white rounded-2xl border border-stone-200 shadow-sm p-6 space-y-6">
          <h2 className="text-lg font-bold text-stone-800 flex items-center gap-2">
            <Factory className="w-5 h-5 text-amber-500" />
            Manufacturer & Invoice Info
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
            {/* Manufacturer Selector */}
            <div>
              <label className="block text-xs font-bold text-stone-600 uppercase tracking-wider mb-2">
                Manufacturer <span className="text-red-500">*</span>
              </label>
              <SearchableSelect
                options={manufacturers}
                value={selectedManufacturer}
                onChange={setSelectedManufacturer}
                placeholder="Select Manufacturer"
              />
            </div>

            {/* Company Name */}
            <div>
              <label className="block text-xs font-bold text-stone-600 uppercase tracking-wider mb-2">
                Company
              </label>
              <input
                type="text"
                value={mfrCompany}
                onChange={(e) => setMfrCompany(e.target.value)}
                readOnly
                className="w-full px-4 py-3 text-sm bg-stone-100 border border-stone-200 rounded-xl text-stone-500 cursor-not-allowed font-medium"
                placeholder="Company Name"
              />
            </div>

            {/* Mobile Number */}
            <div>
              <label className="block text-xs font-bold text-stone-600 uppercase tracking-wider mb-2">
                Mobile
              </label>
              <input
                type="text"
                value={mfrMobile}
                onChange={(e) => setMfrMobile(e.target.value)}
                readOnly
                className="w-full px-4 py-3 text-sm bg-stone-100 border border-stone-200 rounded-xl text-stone-500 cursor-not-allowed font-medium"
                placeholder="Mobile Number"
              />
            </div>

            {/* Bill / Invoice Number */}
            <div>
              <label className="block text-xs font-bold text-stone-600 uppercase tracking-wider mb-2">
                Bill / Invoice No. <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={billNo}
                onChange={(e) => setBillNo(e.target.value)}
                className="w-full px-4 py-3 text-sm bg-stone-50/50 border border-stone-200 rounded-xl focus:ring-2 focus:ring-amber-500 focus:border-amber-500 font-mono font-semibold"
                placeholder="e.g. MB-1001"
              />
            </div>

            {/* Bill Date */}
            <div>
              <label className="block text-xs font-bold text-stone-600 uppercase tracking-wider mb-2">
                Bill Date <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="date"
                  required
                  value={billDate}
                  onChange={(e) => setBillDate(e.target.value)}
                  className="w-full px-4 py-3 text-sm bg-stone-50/50 border border-stone-200 rounded-xl focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
                />
              </div>
            </div>
            
            {/* Address (Full width below) */}
            <div className="col-span-1 md:col-span-2 lg:col-span-5">
              <label className="block text-xs font-bold text-stone-600 uppercase tracking-wider mb-2">
                Address
              </label>
              <input
                type="text"
                value={mfrAddress}
                onChange={(e) => setMfrAddress(e.target.value)}
                readOnly
                className="w-full px-4 py-3 text-sm bg-stone-100 border border-stone-200 rounded-xl text-stone-500 cursor-not-allowed font-medium"
                placeholder="Full Address"
              />
            </div>
          </div>
        </div>

        {/* Bill Items Section */}
        <div className="bg-white rounded-2xl border border-stone-200 shadow-sm p-6 space-y-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <h2 className="text-lg font-bold text-stone-800 flex items-center gap-2">
              <FileText className="w-5 h-5 text-amber-500" />
              Bill Items
            </h2>
            <div className="flex items-center gap-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="radio" name="itemLanguage" value="english" checked={itemLanguage === "english"} onChange={() => setItemLanguage("english")} className="text-amber-500 focus:ring-amber-500" />
                <span className="text-sm font-medium text-stone-700">English</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer mr-2">
                <input type="radio" name="itemLanguage" value="gujarati" checked={itemLanguage === "gujarati"} onChange={() => setItemLanguage("gujarati")} className="text-amber-500 focus:ring-amber-500" />
                <span className="text-sm font-medium text-stone-700">Gujarati</span>
              </label>
              <button
                type="button"
                onClick={handleAddItem}
                className="inline-flex items-center gap-2 bg-amber-50 text-amber-700 hover:bg-amber-100 px-3.5 py-1.5 rounded-lg text-sm font-semibold transition-colors border border-amber-200"
              >
                <Plus className="w-4 h-4" /> Add Item
              </button>
            </div>
          </div>

          {/* Image Scan Status & Preview Banner */}
          {(scanningImage || imageScanStatus) && (
            <div
              className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                scanningImage
                  ? "bg-amber-50/70 border-amber-200 text-amber-900"
                  : imageScanStatus?.type === "success"
                  ? "bg-emerald-50/80 border-emerald-200 text-emerald-900"
                  : "bg-red-50/80 border-red-200 text-red-900"
              }`}
            >
              <div className="flex items-start sm:items-center gap-3">
                {uploadedImagePreview && (
                  <button
                    type="button"
                    onClick={() => setShowImagePreviewModal(true)}
                    className="shrink-0 w-12 h-12 rounded-lg overflow-hidden border border-stone-200 bg-white hover:opacity-90 transition-opacity relative"
                    title="View uploaded image"
                  >
                    <Image
                      src={uploadedImagePreview}
                      alt="Uploaded bill"
                      fill
                      unoptimized
                      className="object-cover"
                    />
                  </button>
                )}
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm font-bold">
                    {scanningImage ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin text-amber-600 shrink-0" />
                        <span>
                          Checking image for Item Name, Gross, Net Wt, Touch, W, Fine, Wt1000 PCS, Rate, Amt
                          {scanProgress > 0 ? ` (${scanProgress}%)` : "..."}
                        </span>
                      </>
                    ) : imageScanStatus?.type === "success" ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>{imageScanStatus.message}</span>
                      </>
                    ) : (
                      <>
                        <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                        <span>{imageScanStatus?.message}</span>
                      </>
                    )}
                  </div>
                  {!scanningImage && imageScanStatus?.type === "success" && (
                    <p className="text-xs text-emerald-700">
                      Mapped fields: Description, GROSS(G), NET WT(G), TOUCH, W, FINE, WT/1000 PCS, RATE(/KG), AMT
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                {uploadedImagePreview && (
                  <button
                    type="button"
                    onClick={() => setShowImagePreviewModal(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white border border-stone-200 text-stone-700 rounded-lg hover:bg-stone-50"
                  >
                    <ImageIcon className="w-3.5 h-3.5" /> Preview
                  </button>
                )}
                {!scanningImage && (
                  <button
                    type="button"
                    onClick={() => setImageScanStatus(null)}
                    className="p-1.5 text-stone-400 hover:text-stone-700 rounded-lg hover:bg-white/70"
                    title="Dismiss"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Items Entry & Added Rows (Create-Bill style) */}
          <div className="w-full">
            {/* Header Row (Desktop Only) */}
            <div className="hidden lg:grid grid-cols-[2.2fr_1fr_1fr_0.9fr_0.8fr_1.1fr_1.1fr_1fr_1.1fr_auto] gap-2 mb-2 px-2 items-end">
              <div className="text-xs font-bold text-stone-500 uppercase tracking-wider">{tH.Description}</div>
              <div className="text-xs font-bold text-stone-500 uppercase tracking-wider">{tH.Gross}</div>
              <div className="text-xs font-bold text-stone-500 uppercase tracking-wider">{tH.NetWt}</div>
              <div className="text-xs font-bold text-stone-500 uppercase tracking-wider">{tH.Touch}</div>
              <div className="text-xs font-bold text-stone-500 uppercase tracking-wider">{tH.W}</div>
              <div className="text-xs font-bold text-stone-500 uppercase tracking-wider">{tH.Fine}</div>
              <div className="text-xs font-bold text-stone-500 uppercase tracking-wider">{tH.Wt1000pcs}</div>
              <div className="text-xs font-bold text-stone-500 uppercase tracking-wider">{tH.Rate}</div>
              <div className="text-xs font-bold text-stone-500 uppercase tracking-wider">{tH.Amount}</div>
              <div className="w-20 text-center text-xs font-bold text-stone-500 uppercase tracking-wider">{tH.Action}</div>
            </div>

            {/* Single Input Row */}
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-[2.2fr_1fr_1fr_0.9fr_0.8fr_1.1fr_1.1fr_1fr_1.1fr_auto] gap-2 items-end bg-stone-50 p-4 lg:p-2 rounded-xl border border-stone-200 mt-3">
              <div className="col-span-2 sm:col-span-4 md:col-span-5 lg:col-span-1">
                <label className="lg:hidden block text-xs font-semibold text-stone-500 mb-1">{tH.Description}</label>
                <input
                  id="mfrInputDescription"
                  type="text"
                  placeholder="Item"
                  value={draftItem.description}
                  onChange={(e) => handleDraftChange("description", e.target.value)}
                  onKeyDown={(e) => focusNextInput(e, "mfrInputGross")}
                  className="w-full px-2.5 py-2 bg-white border border-stone-200 rounded-lg text-sm focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
                />
              </div>
              <div>
                <label className="lg:hidden block text-xs font-semibold text-stone-500 mb-1">{tH.Gross}</label>
                <input
                  id="mfrInputGross"
                  type="number"
                  step="any"
                  placeholder="0"
                  value={draftItem.gross}
                  onChange={(e) => handleDraftChange("gross", e.target.value)}
                  onKeyDown={(e) => focusNextInput(e, "mfrInputNetWt")}
                  className="w-full px-2.5 py-2 bg-white border border-stone-200 rounded-lg text-sm font-mono focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
                />
              </div>
              <div>
                <label className="lg:hidden block text-xs font-semibold text-stone-500 mb-1">{tH.NetWt}</label>
                <input
                  id="mfrInputNetWt"
                  type="number"
                  step="any"
                  placeholder="0"
                  value={draftItem.netWt}
                  onChange={(e) => handleDraftChange("netWt", e.target.value)}
                  onKeyDown={(e) => focusNextInput(e, "mfrInputTouch")}
                  className="w-full px-2.5 py-2 bg-white border border-stone-200 rounded-lg text-sm font-mono focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
                />
              </div>
              <div>
                <label className="lg:hidden block text-xs font-semibold text-stone-500 mb-1">{tH.Touch}</label>
                <input
                  id="mfrInputTouch"
                  type="number"
                  step="any"
                  placeholder="0"
                  value={draftItem.touch}
                  onChange={(e) => handleDraftChange("touch", e.target.value)}
                  onKeyDown={(e) => focusNextInput(e, "mfrInputW")}
                  className="w-full px-2.5 py-2 bg-white border border-stone-200 rounded-lg text-sm font-mono focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
                />
              </div>
              <div>
                <label className="lg:hidden block text-xs font-semibold text-stone-500 mb-1">{tH.W}</label>
                <input
                  id="mfrInputW"
                  type="number"
                  step="any"
                  placeholder="0"
                  value={draftItem.w}
                  onChange={(e) => handleDraftChange("w", e.target.value)}
                  onKeyDown={(e) => focusNextInput(e, "mfrInputFine")}
                  className="w-full px-2.5 py-2 bg-white border border-stone-200 rounded-lg text-sm font-mono focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
                />
              </div>
              <div className="relative">
                <label className="lg:hidden block text-xs font-semibold text-stone-500 mb-1">{tH.Fine}</label>
                {originalFine && (
                  <div className="absolute -top-6 right-0 text-[10px] font-bold text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200 shadow-sm whitespace-nowrap z-10">
                    Round off (Orig: {originalFine})
                  </div>
                )}
                <input
                  id="mfrInputFine"
                  type="number"
                  step="any"
                  placeholder="0"
                  value={draftItem.fine}
                  onChange={(e) => handleDraftChange("fine", e.target.value)}
                  onBlur={(e) => {
                    const rawVal = e.target.value;
                    if (rawVal === "") return;
                    const parsed = parseFloat(rawVal);
                    const rounded = formatRoundedWhole(rawVal);
                    if (Number.isFinite(parsed) && Math.abs(parsed - parseFloat(rounded)) > 1e-6) {
                      setOriginalFine(Number(parsed.toFixed(3)).toString());
                    } else {
                      setOriginalFine("");
                    }
                    setDraftItem((prev) => ({ ...prev, fine: rounded }));
                  }}
                  onKeyDown={(e) => focusNextInput(e, "mfrInputWt1000")}
                  className="w-full px-2.5 py-2 bg-white border border-stone-200 rounded-lg text-sm font-mono font-semibold focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
                />
              </div>
              <div>
                <label className="lg:hidden block text-xs font-semibold text-stone-500 mb-1">{tH.Wt1000pcs}</label>
                <input
                  id="mfrInputWt1000"
                  type="number"
                  step="any"
                  placeholder="0"
                  value={draftItem.wt1000pcs}
                  onChange={(e) => handleDraftChange("wt1000pcs", e.target.value)}
                  onKeyDown={(e) => focusNextInput(e, "mfrInputRate")}
                  className="w-full px-2.5 py-2 bg-white border border-stone-200 rounded-lg text-sm font-mono focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
                />
              </div>
              <div>
                <label className="lg:hidden block text-xs font-semibold text-stone-500 mb-1">{tH.Rate}</label>
                <input
                  id="mfrInputRate"
                  type="number"
                  step="any"
                  placeholder="0.00"
                  value={draftItem.rate}
                  onChange={(e) => handleDraftChange("rate", e.target.value)}
                  onKeyDown={(e) => focusNextInput(e, "mfrInputAmount")}
                  className="w-full px-2.5 py-2 bg-white border border-stone-200 rounded-lg text-sm font-mono focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
                />
              </div>
              <div className="relative">
                <label className="lg:hidden block text-xs font-semibold text-stone-500 mb-1">{tH.Amount}</label>
                {originalAmount && (
                  <div className="absolute -top-6 right-0 text-[10px] font-bold text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200 shadow-sm whitespace-nowrap z-10">
                    Round off (Orig: {originalAmount})
                  </div>
                )}
                <input
                  id="mfrInputAmount"
                  type="number"
                  step="any"
                  placeholder="0"
                  value={draftItem.amount}
                  onChange={(e) => handleDraftChange("amount", e.target.value)}
                  onBlur={(e) => {
                    const rawVal = e.target.value;
                    if (rawVal === "") return;
                    const parsed = parseFloat(rawVal);
                    const rounded = formatRoundedWhole(rawVal);
                    if (Number.isFinite(parsed) && Math.abs(parsed - parseFloat(rounded)) > 1e-6) {
                      setOriginalAmount(Number(parsed.toFixed(2)).toString());
                    } else {
                      setOriginalAmount("");
                    }
                    setDraftItem((prev) => ({ ...prev, amount: rounded }));
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddItem();
                    }
                  }}
                  className="w-full px-2.5 py-2 bg-white border border-stone-200 rounded-lg text-sm font-mono font-semibold focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
                />
              </div>
              <div className="col-span-2 sm:col-span-4 md:col-span-5 lg:col-span-1 flex items-center justify-end gap-1.5 w-full lg:w-20 shrink-0">
                <button
                  type="button"
                  onClick={clearDraftInputs}
                  className="h-[38px] w-10 flex items-center justify-center bg-stone-200 hover:bg-stone-300 text-stone-600 rounded-lg transition-colors"
                  title="Clear Inputs"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Render Added Items in Next Rows */}
            {items.length > 0 && (
              <div className="mt-4 border-t border-stone-100 pt-3 space-y-3 lg:space-y-1.5">
                {items.map((item, idx) => (
                  <div
                    key={item.id}
                    className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-[2.2fr_1fr_1fr_0.9fr_0.8fr_1.1fr_1.1fr_1fr_1.1fr_auto] gap-2 items-center p-4 lg:p-2 rounded-xl bg-white border border-stone-200 lg:border-stone-100 hover:border-amber-200 hover:shadow-sm transition-all"
                  >
                    <div className="col-span-2 sm:col-span-4 md:col-span-5 lg:col-span-1 pb-2 lg:pb-0 border-b lg:border-b-0 border-stone-100">
                      <span className="lg:hidden text-[10px] text-stone-400 font-bold uppercase block">{tH.Description}</span>
                      <div className="text-sm font-bold text-stone-900 px-0 lg:px-1.5 truncate min-h-[20px]">
                        <span className="text-stone-400 font-mono mr-1.5">{idx + 1}.</span>
                        {item.description}
                      </div>
                    </div>

                    <div className="px-0 lg:px-1.5">
                      <span className="lg:hidden text-[10px] text-stone-400 font-bold uppercase block">{tH.Gross}</span>
                      <div className="text-sm font-mono text-stone-700 min-h-[20px]">{item.gross}</div>
                    </div>

                    <div className="px-0 lg:px-1.5">
                      <span className="lg:hidden text-[10px] text-stone-400 font-bold uppercase block">{tH.NetWt}</span>
                      <div className="text-sm font-mono text-stone-700 min-h-[20px]">{item.netWt}</div>
                    </div>

                    <div className="px-0 lg:px-1.5">
                      <span className="lg:hidden text-[10px] text-stone-400 font-bold uppercase block">{tH.Touch}</span>
                      <div className="text-sm font-mono text-stone-700 min-h-[20px]">{item.touch}</div>
                    </div>

                    <div className="px-0 lg:px-1.5">
                      <span className="lg:hidden text-[10px] text-stone-400 font-bold uppercase block">{tH.W}</span>
                      <div className="text-sm font-mono text-stone-700 min-h-[20px]">{item.w}</div>
                    </div>

                    <div className="px-0 lg:px-1.5">
                      <span className="lg:hidden text-[10px] text-stone-400 font-bold uppercase block">{tH.Fine}</span>
                      <div className="text-sm font-mono font-semibold text-amber-700 min-h-[20px]">{formatRoundedWhole(item.fine)}</div>
                    </div>

                    <div className="px-0 lg:px-1.5">
                      <span className="lg:hidden text-[10px] text-stone-400 font-bold uppercase block">{tH.Wt1000pcs}</span>
                      <div className="text-sm font-mono text-stone-700 min-h-[20px]">{item.wt1000pcs}</div>
                    </div>

                    <div className="px-0 lg:px-1.5">
                      <span className="lg:hidden text-[10px] text-stone-400 font-bold uppercase block">{tH.Rate}</span>
                      <div className="text-sm font-mono text-stone-700 min-h-[20px]">{item.rate}</div>
                    </div>

                    <div className="px-0 lg:px-1.5">
                      <span className="lg:hidden text-[10px] text-stone-400 font-bold uppercase block">{tH.Amount}</span>
                      <div className="text-sm font-mono font-bold text-stone-900 min-h-[20px]">{formatRoundedWhole(item.amount)}</div>
                    </div>

                    <div className="col-span-2 sm:col-span-4 md:col-span-5 lg:col-span-1 flex items-center justify-end gap-1 mt-2 lg:mt-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-stone-100 w-full lg:w-20 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleEditAddedItem(idx)}
                        className="h-8 w-8 flex items-center justify-center text-stone-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors shrink-0"
                        title="Edit Item"
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeItemRow(item.id)}
                        className="h-8 w-8 flex items-center justify-center text-stone-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors shrink-0"
                        title="Delete Item"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Current Bill Totals */}
          <div className="mt-4 p-4 rounded-xl bg-amber-50/50 border border-amber-100 flex flex-col sm:flex-row justify-end gap-8">
            <div className="flex items-center gap-3">
              <span className="text-sm font-semibold text-stone-600">Total Fine:</span>
              <span className="text-lg font-bold font-mono text-amber-600">
                {calculatedTotalSilverFine} g
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-sm font-semibold text-stone-600">Total Amount:</span>
              <span className="text-lg font-bold font-mono text-amber-600">
                ₹{roundHalfUp(parseFloat(calculatedNetAmount || "0")).toLocaleString("en-IN")}
              </span>
            </div>
          </div>

          {/* Outstanding Balances inside Items card */}
          <div className="mt-8 pt-6 border-t border-stone-200">
            <h3 className="text-sm font-bold text-stone-900 mb-4">Outstanding Balances</h3>
            <div className="flex flex-col sm:flex-row gap-6">
              <div>
                <label className="block text-xs font-semibold text-stone-500 mb-2 uppercase tracking-wider">
                  Amount (₹)
                </label>
                <input
                  type="number"
                  value={previousAmount}
                  readOnly
                  disabled
                  placeholder="0"
                  className="block w-full sm:w-48 px-4 py-3 sm:text-sm border border-stone-200 rounded-xl bg-stone-100 text-stone-500 cursor-not-allowed transition-all font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-500 mb-2 uppercase tracking-wider">
                  Outstanding Fine (g)
                </label>
                <input
                  type="number"
                  value={previousSilver}
                  readOnly
                  disabled
                  placeholder="0"
                  className="block w-full sm:w-48 px-4 py-3 sm:text-sm border border-stone-200 rounded-xl bg-stone-100 text-stone-500 cursor-not-allowed transition-all font-bold"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-4 mt-8">
          <button
            type="submit"
            disabled={saving}
            className="px-8 py-3.5 text-base font-extrabold text-white bg-stone-900 hover:bg-stone-800 rounded-xl transition-all shadow-md hover:shadow-lg focus:ring-4 focus:ring-stone-200"
          >
            {saving ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin inline mr-2" /> Saving...
              </>
            ) : (
              editingId ? "Update Bill" : "Submit"
            )}
          </button>
        </div>
      </form>
      )}

      {/* Recent Bills History Section */}
      {showHistory && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-sm">
              <p className="text-xs font-bold text-stone-500 uppercase tracking-wider mb-1">Total Bills</p>
              <p className="text-2xl font-black text-stone-900">{filteredBills.length}</p>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-sm">
              <p className="text-xs font-bold text-stone-500 uppercase tracking-wider mb-1">Total Bill Amount</p>
              <p className="text-2xl font-black text-stone-900">
                ₹{roundHalfUp(filteredBills.reduce((acc, b) => acc + parseFloat(b.netAmount || b.grossAmount || "0"), 0)).toLocaleString('en-IN')}
              </p>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-sm">
              <p className="text-xs font-bold text-stone-500 uppercase tracking-wider mb-1">Total Fine</p>
              <p className="text-2xl font-black text-stone-900">
                {roundHalfUp(filteredBills.reduce((acc, b) => acc + parseFloat(b.totalSilverFine || "0"), 0))} g
              </p>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-sm">
              <p className="text-xs font-bold text-stone-500 uppercase tracking-wider mb-1">Total Gross Wt</p>
              <p className="text-2xl font-black text-stone-900">
                {Number(
                  filteredBills
                    .reduce((acc, b) => acc + parseFloat(b.totalWeight || "0"), 0)
                    .toFixed(3)
                )} g
              </p>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-stone-200 shadow-sm p-6 space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <h2 className="text-lg font-bold text-stone-800 flex items-center gap-2">
                  <History className="w-5 h-5 text-amber-500" />
                  Recent Manufacturer Bills
                </h2>
                <p className="text-xs text-stone-500">History of purchase bills added to manufacturers</p>
              </div>

              <div className="relative w-full sm:w-72">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
                <input
                  type="text"
                  placeholder="Search by Bill No or Manufacturer..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 bg-stone-50 border border-stone-200 rounded-xl text-sm focus:ring-2 focus:ring-amber-500"
                />
              </div>
            </div>

        {/* Table */}
        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-amber-500" />
          </div>
        ) : filteredBills.length === 0 ? (
          <div className="text-center py-12 bg-stone-50/50 rounded-xl border border-dashed border-stone-200">
            <IndianRupee className="w-10 h-10 text-stone-300 mx-auto mb-2" />
            <p className="text-sm font-medium text-stone-500">No manufacturer bills found</p>
          </div>
        ) : (
          <div className="overflow-x-auto border border-stone-200 rounded-xl">
            <table className="w-full text-left text-sm">
              <thead className="bg-stone-50 border-b border-stone-200 text-stone-600 font-semibold text-xs uppercase tracking-wider">
                <tr>
                  <th className="p-3">Bill No</th>
                  <th className="p-3">Date</th>
                  <th className="p-3">Manufacturer</th>
                  <th className="p-3 text-right">Silver Fine (g)</th>
                  <th className="p-3 text-right">Net Amount (₹)</th>
                  <th className="p-3 text-center">Status</th>
                  <th className="p-3 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200 bg-white">
                {filteredBills.map((b) => (
                  <tr key={b.id} className="hover:bg-stone-50/60 transition-colors">
                    <td className="p-3 font-mono font-bold text-amber-700">{b.billNo}</td>
                    <td className="p-3 text-stone-600">{b.date}</td>
                    <td className="p-3 font-semibold text-stone-900">{b.manufacturerName}</td>
                    <td className="p-3 text-right font-mono text-stone-800">{roundHalfUp(parseFloat(b.totalSilverFine || "0"))} g</td>
                    <td className="p-3 text-right font-mono font-bold text-stone-900">
                      ₹{roundHalfUp(parseFloat(b.netAmount || "0")).toLocaleString("en-IN")}
                    </td>
                    <td className="p-3 text-center">
                      <span
                        className={`inline-block px-2.5 py-1 rounded-full text-xs font-bold ${
                          b.paymentStatus === "Paid"
                            ? "bg-green-100 text-green-800"
                            : b.paymentStatus === "Partial"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-red-100 text-red-800"
                        }`}
                      >
                        {b.paymentStatus}
                      </span>
                    </td>
                    <td className="p-3 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          onClick={() => handleWhatsApp(b)}
                          className="p-1.5 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                          title="Send via WhatsApp"
                        >
                          <WhatsAppIcon className="w-5 h-5" />
                        </button>
                        <button
                          onClick={() => handleViewBillPdf(b)}
                          className="p-1.5 text-stone-500 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors"
                          title="View Bill PDF"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleEditBill(b)}
                          className="p-1.5 text-stone-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                          title="Edit Bill"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteBill(b.id)}
                          className="p-1.5 text-stone-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          title="Delete Bill"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
          </div>
        </div>
      )}

      {/* Bill PDF Preview Modal */}
      {viewingBill && pdfPreviewUrl && (
        <div
          className="fixed inset-0 z-[80] bg-stone-900/55 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={closePdfPreview}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl h-[85vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-stone-200 bg-stone-50/70 shrink-0">
              <div>
                <h3 className="text-lg font-extrabold text-stone-900">
                  Bill PDF Preview
                </h3>
                <p className="text-xs text-stone-500">
                  Bill No: #{viewingBill.billNo} &bull; {viewingBill.manufacturerName}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleDownloadBillPdf(viewingBill)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs sm:text-sm font-bold transition-colors shadow-sm"
                >
                  <Download className="w-4 h-4" /> Download PDF
                </button>
                <button
                  type="button"
                  onClick={() => handleWhatsApp(viewingBill)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-green-600 hover:bg-green-700 text-white rounded-xl text-xs sm:text-sm font-bold transition-colors shadow-sm"
                >
                  <WhatsAppIcon className="w-4 h-4" /> WhatsApp
                </button>
                <button
                  type="button"
                  onClick={closePdfPreview}
                  aria-label="Close PDF Preview"
                  className="p-2 text-stone-400 hover:text-stone-700 rounded-xl hover:bg-stone-200/70 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="flex-1 w-full h-full bg-stone-100">
              <iframe
                src={pdfPreviewUrl}
                className="w-full h-full border-none"
                title={`Bill ${viewingBill.billNo} PDF Preview`}
              />
            </div>
          </div>
        </div>
      )}

      {/* Uploaded Image Preview Modal */}
      {showImagePreviewModal && uploadedImagePreview && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden shadow-2xl flex flex-col">
            <div className="flex justify-between items-center px-6 py-4 border-b border-stone-200">
              <h3 className="text-lg font-bold text-stone-900 flex items-center gap-2">
                <ImageIcon className="w-5 h-5 text-amber-500" />
                Uploaded Bill Image
              </h3>
              <button
                type="button"
                onClick={() => setShowImagePreviewModal(false)}
                className="p-2 text-stone-400 hover:text-stone-700 rounded-xl hover:bg-stone-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 overflow-auto bg-stone-100 flex items-center justify-center">
              <Image
                src={uploadedImagePreview}
                alt="Uploaded bill preview"
                width={1200}
                height={900}
                unoptimized
                className="w-auto h-auto max-w-full max-h-[75vh] object-contain rounded-lg shadow"
              />
            </div>
          </div>
        </div>
      )}
      <SuccessPopupModal data={successPopup} onClose={() => setSuccessPopup(null)} />
    </div>
  );
}
