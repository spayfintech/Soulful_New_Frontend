import { useEffect, useMemo, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  X,
  Copy,
  Check,
  RefreshCw,
  Loader2,
  ShieldCheck,
  Clock3,
  Smartphone,
} from "lucide-react";

const SUCCESS_STATUSES = [
  "success",
  "successful",
  "paid",
  "completed",
  "complete",
  "captured",
  "approved",
  "00",
];

const FAILED_STATUSES = [
  "failed",
  "failure",
  "cancelled",
  "canceled",
  "declined",
  "rejected",
];

function normalize(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase();
}

/**
 * Recursively search an object for a value.
 */
function recursiveFindByKeys(value, keys) {
  if (!value || typeof value !== "object") {
    return null;
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      const result = recursiveFindByKeys(item, keys);

      if (result !== null && result !== undefined && result !== "") {
        return result;
      }
    }

    return null;
  }

  for (const key of keys) {
    if (
      Object.prototype.hasOwnProperty.call(value, key) &&
      value[key] !== null &&
      value[key] !== undefined &&
      value[key] !== ""
    ) {
      return value[key];
    }
  }

  for (const nestedValue of Object.values(value)) {
    if (nestedValue && typeof nestedValue === "object") {
      const result = recursiveFindByKeys(nestedValue, keys);

      if (result !== null && result !== undefined && result !== "") {
        return result;
      }
    }
  }

  return null;
}

/**
 * Find a UPI URI / QR payload from Airpay response.
 */
function extractQrPayload(gateway) {
  if (!gateway) {
    return null;
  }

  const priorityKeys = [
    "qr_string",
    "qrString",
    "qr_data",
    "qrData",
    "upi_qr",
    "upiQr",
    "upi_string",
    "upiString",
    "upi_link",
    "upiLink",
    "qr_code",
    "qrCode",
    "qrcode",
    "qr",
  ];

  const direct = recursiveFindByKeys(gateway, priorityKeys);

  if (typeof direct === "string" && direct.trim()) {
    return direct.trim();
  }

  return null;
}

/**
 * Find Airpay transaction ID.
 */
function extractTransactionId(gateway) {
  if (!gateway) {
    return null;
  }

  const transactionKeys = [
    "ap_transactionid",
    "ap_transaction_id",
    "transactionid",
    "transaction_id",
    "txn_id",
    "txnid",
  ];

  const transactionId = recursiveFindByKeys(
    gateway,
    transactionKeys
  );

  return transactionId ? String(transactionId).trim() : null;
}

function getGatewayStatus(gateway) {
  if (!gateway) {
    return null;
  }

  const statusKeys = [
    "transaction_status",
    "payment_status",
    "txn_status",
    "status",
    "status_code",
  ];

  const status = recursiveFindByKeys(gateway, statusKeys);

  return status ? normalize(status) : null;
}

function isUpiPayload(value) {
  return (
    typeof value === "string" &&
    value.toLowerCase().startsWith("upi://")
  );
}

function isImagePayload(value) {
  return (
    typeof value === "string" &&
    value.startsWith("data:image/")
  );
}

function isHttpPayload(value) {
  return (
    typeof value === "string" &&
    /^https?:\/\//i.test(value)
  );
}

export default function AirpayQrModal({
  open,
  onClose,
  amount,
  paymentId,
  orderId,
  gatewayResponse,
  transactionId,
  onCheckStatus,
  checkingStatus = false,
  paymentStatus = "pending",
  error = null,
}) {
  const [copied, setCopied] = useState(false);
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    if (!open) {
      setSeconds(0);
      return undefined;
    }

    const interval = setInterval(() => {
      setSeconds((previous) => previous + 1);
    }, 1000);

    return () => clearInterval(interval);
  }, [open]);

  const qrPayload = useMemo(() => {
    return extractQrPayload(gatewayResponse);
  }, [gatewayResponse]);

  const detectedTransactionId = useMemo(() => {
    return (
      transactionId ||
      extractTransactionId(gatewayResponse)
    );
  }, [transactionId, gatewayResponse]);

  const detectedGatewayStatus = useMemo(() => {
    return getGatewayStatus(gatewayResponse);
  }, [gatewayResponse]);

  const handleCopy = async () => {
    if (!qrPayload) {
      return;
    }

    try {
      await navigator.clipboard.writeText(qrPayload);

      setCopied(true);

      setTimeout(() => {
        setCopied(false);
      }, 2000);
    } catch (error) {
      console.error("Unable to copy UPI payload:", error);
    }
  };

  const displayStatus = normalize(paymentStatus);

  const isSuccess =
    SUCCESS_STATUSES.includes(displayStatus) ||
    SUCCESS_STATUSES.includes(detectedGatewayStatus);

  const isFailed =
    FAILED_STATUSES.includes(displayStatus) ||
    FAILED_STATUSES.includes(detectedGatewayStatus);

  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
      {/* Overlay */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={!checkingStatus ? onClose : undefined}
      />

      {/* Modal */}
      <div className="relative w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-gray-100 px-6 py-5">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="text-[#8B0D3A]" size={21} />

              <h2 className="text-lg font-semibold text-gray-900">
                Complete Payment
              </h2>
            </div>

            <p className="mt-1 text-xs text-gray-500">
              Secure UPI payment powered by Airpay
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={checkingStatus}
            className="rounded-full p-2 text-gray-500 transition hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <X size={20} />
          </button>
        </div>

        {/* Amount */}
        <div className="px-6 pt-6 text-center">
          <p className="text-xs uppercase tracking-wider text-gray-400">
            Amount Payable
          </p>

          <p className="mt-1 text-3xl font-bold text-[#8B0D3A]">
            ₹{Number(amount || 0).toLocaleString("en-IN", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </p>

          {orderId && (
            <p className="mt-2 text-xs text-gray-400">
              Order #{orderId}
            </p>
          )}
        </div>

        {/* SUCCESS */}
        {isSuccess ? (
          <div className="px-6 py-10 text-center">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-green-100">
              <Check
                size={42}
                className="text-green-600"
              />
            </div>

            <h3 className="mt-5 text-xl font-semibold text-gray-900">
              Payment Successful
            </h3>

            <p className="mt-2 text-sm text-gray-500">
              Your payment has been confirmed successfully.
            </p>

            {detectedTransactionId && (
              <div className="mt-5 rounded-xl bg-gray-50 p-3">
                <p className="text-xs text-gray-400">
                  Transaction ID
                </p>

                <p className="mt-1 break-all text-sm font-medium text-gray-700">
                  {detectedTransactionId}
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              className="mt-6 w-full rounded-xl bg-[#8B0D3A] px-5 py-3 font-medium text-white transition hover:bg-[#6b0a2e]"
            >
              Continue
            </button>
          </div>
        ) : (
          <>
            {/* Instructions */}
            <div className="px-6 pt-5">
              <div className="rounded-2xl bg-[#8B0D3A]/5 p-4">
                <div className="flex gap-3">
                  <Smartphone
                    size={20}
                    className="mt-0.5 shrink-0 text-[#8B0D3A]"
                  />

                  <div>
                    <p className="text-sm font-semibold text-gray-800">
                      Scan & Pay
                    </p>

                    <p className="mt-1 text-xs leading-5 text-gray-500">
                      Open any UPI app such as PhonePe, Google Pay,
                      Paytm or BHIM and scan the QR code below.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* QR */}
            <div className="flex justify-center px-6 py-7">
              <div className="flex min-h-[250px] min-w-[250px] items-center justify-center rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
                {isUpiPayload(qrPayload) ? (
                  <QRCodeSVG
                    value={qrPayload}
                    size={210}
                    level="M"
                    includeMargin
                  />
                ) : isImagePayload(qrPayload) ? (
                  <img
                    src={qrPayload}
                    alt="Airpay UPI QR"
                    className="h-[210px] w-[210px] object-contain"
                  />
                ) : isHttpPayload(qrPayload) ? (
                  <img
                    src={qrPayload}
                    alt="Airpay QR"
                    className="h-[210px] w-[210px] object-contain"
                  />
                ) : (
                  <div className="px-5 text-center">
                    <Loader2
                      size={30}
                      className="mx-auto animate-spin text-[#8B0D3A]"
                    />

                    <p className="mt-3 text-sm font-medium text-gray-700">
                      Preparing secure QR...
                    </p>

                    <p className="mt-1 text-xs text-gray-400">
                      Please wait for the Airpay QR response.
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Transaction */}
            {detectedTransactionId && (
              <div className="mx-6 rounded-xl border border-gray-100 bg-gray-50 p-3">
                <p className="text-xs text-gray-400">
                  Airpay Transaction ID
                </p>

                <p className="mt-1 break-all text-xs font-medium text-gray-700">
                  {detectedTransactionId}
                </p>
              </div>
            )}

            {/* UPI payload copy */}
            {qrPayload && isUpiPayload(qrPayload) && (
              <div className="px-6 pt-4">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50"
                >
                  {copied ? (
                    <>
                      <Check size={16} />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy size={16} />
                      Copy UPI Payment Link
                    </>
                  )}
                </button>
              </div>
            )}

            {/* Status */}
            <div className="px-6 pt-5">
              <div className="flex items-center justify-center gap-2 text-xs text-gray-500">
                <Clock3 size={15} />

                {checkingStatus
                  ? "Checking payment status..."
                  : "Waiting for payment confirmation"}
              </div>

              {seconds > 0 && (
                <p className="mt-1 text-center text-[11px] text-gray-400">
                  Waiting {seconds}s
                </p>
              )}
            </div>

            {/* Error */}
            {error && (
              <div className="mx-6 mt-4 rounded-xl border border-red-200 bg-red-50 p-3">
                <p className="text-center text-xs text-red-600">
                  {error}
                </p>
              </div>
            )}

            {/* Check status */}
            <div className="px-6 py-6">
              <button
                type="button"
                onClick={onCheckStatus}
                disabled={
                  checkingStatus ||
                  !paymentId ||
                  !detectedTransactionId
                }
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#8B0D3A] px-5 py-3 font-medium text-white transition hover:bg-[#6b0a2e] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {checkingStatus ? (
                  <>
                    <Loader2
                      size={17}
                      className="animate-spin"
                    />
                    Checking Payment...
                  </>
                ) : (
                  <>
                    <RefreshCw size={17} />
                    Check Payment Status
                  </>
                )}
              </button>

              {!detectedTransactionId && (
                <p className="mt-2 text-center text-[11px] text-amber-600">
                  Waiting for Airpay transaction ID...
                </p>
              )}
            </div>

            {/* Failed */}
            {isFailed && (
              <div className="border-t border-red-100 bg-red-50 px-6 py-4">
                <p className="text-center text-xs text-red-600">
                  The payment was not successful. Please try again.
                </p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}