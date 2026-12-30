import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  CreditCard,
  Landmark,
  LoaderCircle,
  Lock,
  QrCode,
  ShieldCheck,
  Wallet,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { toast } from 'sonner';

import {
  type BillingCycle,
  PLAN_BY_ID,
  USD_TO_IDR,
  VAT_RATE,
  formatIdr,
} from '@/config/plans';
import { useWorkspaceStore } from '@/stores/workspace-store';
import { WorkspacePlan } from '@/types/workspace';

type MidtransMethodId =
  | 'QRIS'
  | 'GOPAY'
  | 'BCA_VA'
  | 'MANDIRI_BILL'
  | 'BNI_VA'
  | 'SHOPEEPAY'
  | 'CREDIT_CARD';

interface MidtransMethodOption {
  id: MidtransMethodId;
  label: string;
  description: string;
  icon: typeof QrCode;
}

const PRIMARY_MIDTRANS_METHODS: MidtransMethodOption[] = [
  {
    id: 'QRIS',
    label: 'QRIS',
    description: 'Scan dengan aplikasi e-wallet atau m-banking',
    icon: QrCode,
  },
  {
    id: 'BCA_VA',
    label: 'BCA Virtual Account',
    description: 'Verifikasi otomatis via Midtrans',
    icon: Landmark,
  },
];

const EXTRA_MIDTRANS_METHODS: MidtransMethodOption[] = [
  {
    id: 'GOPAY',
    label: 'GoPay',
    description: 'Bayar langsung dari aplikasi Gojek',
    icon: Wallet,
  },
  {
    id: 'SHOPEEPAY',
    label: 'ShopeePay',
    description: 'Redirect ke aplikasi Shopee / ShopeePay',
    icon: Wallet,
  },
  {
    id: 'MANDIRI_BILL',
    label: 'Mandiri Bill Payment',
    description: "Pembayaran via Livin' by Mandiri",
    icon: Landmark,
  },
  {
    id: 'BNI_VA',
    label: 'BNI Virtual Account',
    description: 'Transfer VA otomatis via BNI Mobile',
    icon: Landmark,
  },
  {
    id: 'CREDIT_CARD',
    label: 'Credit / Debit Card',
    description: 'Visa, Mastercard, atau JCB (3DS)',
    icon: CreditCard,
  },
];

const ALL_METHODS = [...PRIMARY_MIDTRANS_METHODS, ...EXTRA_MIDTRANS_METHODS];

const QR_PATTERN = [
  1, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 0, 0, 1, 1, 1, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0,
  1, 0, 1, 1, 1, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 1, 0, 1, 1, 1,
];

const formatCountdown = (seconds: number): string => {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

const WorkspaceCheckoutPage = () => {
  const { workspaceId } = useParams<{ workspaceId: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const workspaces = useWorkspaceStore((state) => state.workspaces);
  const replaceWorkspace = useWorkspaceStore((state) => state.replaceWorkspace);

  const workspace = workspaces.find((item) => item.id === workspaceId);

  const requestedPlan = searchParams.get('plan')?.toUpperCase();
  const targetPlan: WorkspacePlan =
    requestedPlan === WorkspacePlan.ENTERPRISE
      ? WorkspacePlan.ENTERPRISE
      : WorkspacePlan.PRO;

  const initialCycle: BillingCycle =
    searchParams.get('cycle') === 'annual' ? 'annual' : 'monthly';

  const [cycle, setCycle] = useState<BillingCycle>(initialCycle);
  const [selectedMethod, setSelectedMethod] =
    useState<MidtransMethodId>('QRIS');
  const [showAllMethods, setShowAllMethods] = useState(false);

  const [billingName, setBillingName] = useState('Rizky Gusnaldy');
  const [billingEmail, setBillingEmail] = useState('rizky@socialabs.id');
  const [billingAddress, setBillingAddress] = useState('');

  // Midtrans Snap Modal state
  const [isSnapOpen, setIsSnapOpen] = useState(false);
  const [snapOrderId, setSnapOrderId] = useState('');
  const [snapCountdown, setSnapCountdown] = useState(900);
  const [otpCode, setOtpCode] = useState('112233');
  const [isVerifying, setIsVerifying] = useState(false);

  useEffect(() => {
    if (!isSnapOpen) return;
    const timer = window.setInterval(() => {
      setSnapCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isSnapOpen]);

  if (!workspace) {
    return (
      <div className="mx-auto max-w-2xl px-6 py-16 text-center">
        <p className="text-sm text-slate-500">Workspace not found.</p>
        <button
          type="button"
          onClick={() => navigate('/workspaces')}
          className="mt-4 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white"
        >
          Back to Workspaces
        </button>
      </div>
    );
  }

  const planDef = PLAN_BY_ID[targetPlan];
  const unitUsd = cycle === 'annual' ? planDef.annualUsd : planDef.monthlyUsd;
  const periodMonths = cycle === 'annual' ? 12 : 1;
  const subtotalIdr = unitUsd * periodMonths * USD_TO_IDR;
  const vatIdr = subtotalIdr * VAT_RATE;
  const totalIdr = subtotalIdr + vatIdr;

  const selectedMethodObj =
    ALL_METHODS.find((m) => m.id === selectedMethod) ?? ALL_METHODS[0];

  const handleBack = () => {
    navigate(`/workspaces/${workspace.id}/settings?tab=usage`);
  };

  const handleOpenSnapModal = () => {
    const orderId = `SOCIA-${Date.now().toString().slice(-6)}`;
    setSnapOrderId(orderId);
    setSnapCountdown(
      selectedMethod === 'BCA_VA' ||
        selectedMethod === 'BNI_VA' ||
        selectedMethod === 'MANDIRI_BILL'
        ? 24 * 60 * 60
        : 15 * 60,
    );
    setIsVerifying(false);
    setIsSnapOpen(true);
  };

  const handleCopy = (value: string, label: string) => {
    void navigator.clipboard?.writeText(value);
    toast.success(`${label} disalin`);
  };

  const handleConfirmPayment = async () => {
    if (isVerifying) return;
    setIsVerifying(true);

    // Simulasi verifikasi webhook Midtrans
    await new Promise((resolve) => window.setTimeout(resolve, 800));

    replaceWorkspace({
      ...workspace,
      plan: targetPlan,
      usage: {
        used: workspace.usage?.used ?? 0,
        limit: planDef.dataQuotaLimit,
      },
    });

    setIsVerifying(false);
    setIsSnapOpen(false);
    toast.success(`Workspace upgraded to ${planDef.name} Plan`, {
      description: `Pembayaran ${selectedMethodObj.label} (${snapOrderId}) berhasil. Kuota workspace kini ${planDef.dataQuotaLimit.toLocaleString('en-US')} posts/bulan.`,
    });
    navigate(`/workspaces/${workspace.id}/settings?tab=usage`, {
      replace: true,
    });
  };

  const renderMethodCard = (method: MidtransMethodOption) => {
    const Icon = method.icon;
    const isSelected = selectedMethod === method.id;

    return (
      <button
        key={method.id}
        type="button"
        onClick={() => setSelectedMethod(method.id)}
        className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition ${
          isSelected
            ? 'border-red-600 bg-red-50/40 ring-1 ring-red-600'
            : 'border-slate-200 bg-white hover:border-slate-300'
        }`}
      >
        <div
          className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg ${
            isSelected
              ? 'bg-red-100 text-red-600'
              : 'bg-slate-100 text-slate-600'
          }`}
        >
          <Icon size={16} />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-900">{method.label}</p>
          <p className="mt-0.5 text-xs text-slate-500">{method.description}</p>
        </div>
      </button>
    );
  };

  const renderSnapMethodBody = () => {
    if (
      selectedMethod === 'QRIS' ||
      selectedMethod === 'GOPAY' ||
      selectedMethod === 'SHOPEEPAY'
    ) {
      return (
        <div className="space-y-4 text-center">
          <p className="text-xs text-slate-600">
            Scan QR code menggunakan{' '}
            <strong className="text-slate-900">
              {selectedMethod === 'QRIS'
                ? 'e-wallet atau mobile banking'
                : selectedMethodObj.label}
            </strong>
          </p>

          <div className="mx-auto inline-flex rounded-xl border border-slate-200 bg-white p-4">
            <div className="grid size-40 grid-cols-7 gap-1">
              {QR_PATTERN.map((cell, idx) => (
                <div
                  key={idx}
                  className={
                    cell ? 'rounded-[2px] bg-slate-950' : 'bg-transparent'
                  }
                />
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-left text-xs text-slate-600">
            <ol className="list-decimal space-y-1 pl-4">
              <li>Buka aplikasi pembayaran pilihan Anda.</li>
              <li>Pilih menu Scan / Bayar QRIS.</li>
              <li>
                Periksa nominal {formatIdr(totalIdr)} lalu konfirmasi PIN.
              </li>
            </ol>
          </div>
        </div>
      );
    }

    if (selectedMethod === 'BCA_VA' || selectedMethod === 'BNI_VA') {
      const vaNumber =
        selectedMethod === 'BCA_VA' ? '390108129940112' : '880808129940112';
      return (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              {selectedMethodObj.label} Number
            </p>
            <div className="mt-1.5 flex items-center justify-between gap-2">
              <span className="font-mono text-lg font-bold tracking-wider text-slate-950">
                {vaNumber}
              </span>
              <button
                type="button"
                onClick={() => handleCopy(vaNumber, 'Nomor VA')}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Copy size={12} />
                Copy
              </button>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-600">
            <p className="font-semibold text-slate-800">Cara Pembayaran:</p>
            <ol className="mt-1.5 list-decimal space-y-1 pl-4">
              <li>
                Buka{' '}
                {selectedMethod === 'BCA_VA'
                  ? 'BCA Mobile / myBCA'
                  : 'BNI Mobile'}
                .
              </li>
              <li>Pilih menu Transfer → Virtual Account.</li>
              <li>
                Masukkan nomor VA di atas dan konfirmasi {formatIdr(totalIdr)}.
              </li>
            </ol>
          </div>
        </div>
      );
    }

    if (selectedMethod === 'MANDIRI_BILL') {
      const billerCode = '70012';
      const billKey = '980108129940';
      return (
        <div className="space-y-4">
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                  Company / Biller Code
                </p>
                <p className="font-mono text-base font-bold text-slate-950">
                  {billerCode}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(billerCode, 'Biller Code')}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Copy size={12} />
                Copy
              </button>
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 pt-3">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                  Bill Key / Payment Code
                </p>
                <p className="font-mono text-base font-bold text-slate-950">
                  {billKey}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(billKey, 'Bill Key')}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Copy size={12} />
                Copy
              </button>
            </div>
          </div>

          <p className="text-xs text-slate-500">
            Buka <strong>Livin&apos; by Mandiri</strong> → Bayar → Multipayment
            → masukkan kode perusahaan &amp; bill key di atas.
          </p>
        </div>
      );
    }

    // CREDIT_CARD -> 3D Secure (3DS) OTP verification
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
          <ShieldCheck size={18} className="shrink-0 text-emerald-600" />
          <div>
            <p className="font-semibold text-slate-900">
              3D Secure (3DS) Verification
            </p>
            <p className="text-slate-500">
              Masukkan kode OTP bank untuk kartu 4811 •••• 1114.
            </p>
          </div>
        </div>

        <div>
          <label
            htmlFor="snap-otp"
            className="mb-1.5 block text-xs font-medium text-slate-700"
          >
            OTP Code (Sandbox: 112233)
          </label>
          <input
            id="snap-otp"
            type="text"
            value={otpCode}
            onChange={(e) => setOtpCode(e.target.value)}
            maxLength={6}
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-center font-mono text-base font-semibold tracking-[0.35em] text-slate-950 outline-none focus:border-red-500"
          />
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-slate-50/60">
      <div className="mx-auto max-w-5xl px-6 py-8 lg:py-10">
        {/* Header */}
        <div className="mb-8 flex flex-col justify-between gap-3 border-b border-slate-200 pb-5 sm:flex-row sm:items-center">
          <div>
            <button
              type="button"
              onClick={handleBack}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition hover:text-slate-950"
            >
              <ArrowLeft size={14} />
              <span>Back to Plan &amp; Usage</span>
            </button>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">
              Upgrade Workspace Plan
            </h1>
          </div>

          <div className="inline-flex items-center gap-1.5 self-start rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-600">
            <Lock size={13} className="text-emerald-600" />
            <span>Midtrans Snap (Simulation)</span>
          </div>
        </div>

        {/* 2-Column Layout */}
        <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
          {/* LEFT COLUMN: Payment Method & Billing Details */}
          <div className="space-y-6 lg:col-span-7">
            <section className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="mb-4">
                <h2 className="text-sm font-semibold text-slate-950">
                  Payment Method
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Pilih metode pembayaran yang tersedia melalui Midtrans.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {PRIMARY_MIDTRANS_METHODS.map(renderMethodCard)}
              </div>

              {showAllMethods && (
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {EXTRA_MIDTRANS_METHODS.map(renderMethodCard)}
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowAllMethods((prev) => !prev)}
                className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-red-600 transition hover:text-red-700"
              >
                {showAllMethods ? (
                  <>
                    <ChevronUp size={14} />
                    <span>Hide other Midtrans methods</span>
                  </>
                ) : (
                  <>
                    <ChevronDown size={14} />
                    <span>
                      Show all payment methods ({EXTRA_MIDTRANS_METHODS.length}{' '}
                      more)
                    </span>
                  </>
                )}
              </button>

              {selectedMethod === 'CREDIT_CARD' ? (
                <div className="mt-5 space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <p className="text-xs font-medium text-slate-700">
                    Card Details (Midtrans Sandbox)
                  </p>
                  <input
                    type="text"
                    defaultValue="4811 1111 1111 1114"
                    aria-label="Card number"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 outline-none focus:border-red-500"
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="text"
                      defaultValue="12 / 29"
                      aria-label="Expiry date"
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 outline-none focus:border-red-500"
                    />
                    <input
                      type="text"
                      defaultValue="123"
                      aria-label="CVV"
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 outline-none focus:border-red-500"
                    />
                  </div>
                </div>
              ) : (
                <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs leading-relaxed text-slate-600">
                  Setelah menekan <strong>Pay via Midtrans</strong>, popup
                  pembayaran akan menampilkan instruksi{' '}
                  <strong className="text-slate-900">
                    {selectedMethodObj.label}
                  </strong>{' '}
                  (QR / Virtual Account / Kode Bayar).
                </div>
              )}
            </section>

            {/* Billing Details */}
            <section className="rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="text-sm font-semibold text-slate-950">
                Billing Information
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Digunakan untuk penerbitan invoice workspace.
              </p>

              <div className="mt-4 space-y-4">
                <div>
                  <label
                    htmlFor="billing-name"
                    className="mb-1.5 block text-xs font-medium text-slate-700"
                  >
                    Full Name
                  </label>
                  <input
                    id="billing-name"
                    type="text"
                    value={billingName}
                    onChange={(e) => setBillingName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none transition focus:border-red-500 focus:ring-2 focus:ring-red-500/15"
                  />
                </div>

                <div>
                  <label
                    htmlFor="billing-email"
                    className="mb-1.5 block text-xs font-medium text-slate-700"
                  >
                    Invoice Email
                  </label>
                  <input
                    id="billing-email"
                    type="email"
                    value={billingEmail}
                    onChange={(e) => setBillingEmail(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none transition focus:border-red-500 focus:ring-2 focus:ring-red-500/15"
                  />
                </div>

                <div>
                  <label
                    htmlFor="billing-address"
                    className="mb-1.5 block text-xs font-medium text-slate-700"
                  >
                    Address (Optional)
                  </label>
                  <input
                    id="billing-address"
                    type="text"
                    value={billingAddress}
                    onChange={(e) => setBillingAddress(e.target.value)}
                    placeholder="Jl. Jend. Sudirman No. 1, Jakarta"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-red-500 focus:ring-2 focus:ring-red-500/15"
                  />
                </div>
              </div>
            </section>
          </div>

          {/* RIGHT COLUMN: Clean Order Summary */}
          <div className="lg:sticky lg:top-8 lg:col-span-5">
            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="border-b border-slate-100 pb-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Order Summary
                </p>
                <h2 className="mt-1 text-lg font-semibold text-slate-950">
                  {planDef.name} Plan
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Workspace: {workspace.name}
                </p>
              </div>

              {/* Billing Cycle Switch */}
              <div className="mt-4 flex items-center justify-between">
                <span className="text-xs font-medium text-slate-600">
                  Billing Cycle
                </span>
                <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                  <button
                    type="button"
                    onClick={() => setCycle('monthly')}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                      cycle === 'monthly'
                        ? 'bg-white text-slate-950 shadow-sm'
                        : 'text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    Monthly
                  </button>
                  <button
                    type="button"
                    onClick={() => setCycle('annual')}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                      cycle === 'annual'
                        ? 'bg-white text-slate-950 shadow-sm'
                        : 'text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    Annual (-20%)
                  </button>
                </div>
              </div>

              {/* Included Quota */}
              <ul className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-xs text-slate-600">
                {planDef.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2">
                    <Check
                      size={14}
                      className="mt-0.5 shrink-0 text-emerald-600"
                    />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>

              {/* Breakdown */}
              <div className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>
                    {planDef.name} (
                    {cycle === 'annual' ? '12 months' : '1 month'})
                  </span>
                  <span className="font-medium text-slate-900">
                    {formatIdr(subtotalIdr)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>PPN (11%)</span>
                  <span className="font-medium text-slate-900">
                    {formatIdr(vatIdr)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-3 text-sm font-semibold text-slate-950">
                  <span>Total</span>
                  <span>{formatIdr(totalIdr)}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleOpenSnapModal}
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-lg bg-red-600 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700"
              >
                <span>Pay via Midtrans</span>
              </button>

              <p className="mt-3 text-center text-[11px] text-slate-400">
                Mode simulasi: tidak ada transaksi atau tagihan nyata.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Method-specific Midtrans Snap Simulation Modal */}
      {isSnapOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 bg-slate-950 px-5 py-4 text-white">
              <div>
                <p className="text-sm font-semibold">
                  Midtrans — {selectedMethodObj.label}
                </p>
                <p className="font-mono text-[11px] text-slate-400">
                  Order #{snapOrderId}
                </p>
              </div>

              <div className="flex items-center gap-2.5">
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-800 px-2.5 py-0.5 font-mono text-[11px] text-amber-300">
                  <Clock size={11} />
                  {selectedMethod === 'BCA_VA' ||
                  selectedMethod === 'BNI_VA' ||
                  selectedMethod === 'MANDIRI_BILL'
                    ? '24h'
                    : formatCountdown(snapCountdown)}
                </span>
                <button
                  type="button"
                  disabled={isVerifying}
                  onClick={() => setIsSnapOpen(false)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                  aria-label="Close Midtrans modal"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            <div className="space-y-5 p-5">
              <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                <span className="text-xs text-slate-500">Total Tagihan</span>
                <span className="text-sm font-bold text-slate-950">
                  {formatIdr(totalIdr)}
                </span>
              </div>

              {renderSnapMethodBody()}

              <div className="space-y-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  disabled={isVerifying}
                  onClick={() => void handleConfirmPayment()}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-red-600 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
                >
                  {isVerifying ? (
                    <>
                      <LoaderCircle size={16} className="animate-spin" />
                      <span>Memverifikasi Webhook...</span>
                    </>
                  ) : (
                    <span>
                      {selectedMethod === 'CREDIT_CARD'
                        ? 'Verifikasi 3DS & Bayar'
                        : 'Simulasi Pembayaran Berhasil'}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  disabled={isVerifying}
                  onClick={() => setIsSnapOpen(false)}
                  className="w-full rounded-lg border border-slate-200 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-50"
                >
                  Batalkan / Pilih Metode Lain
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default WorkspaceCheckoutPage;
