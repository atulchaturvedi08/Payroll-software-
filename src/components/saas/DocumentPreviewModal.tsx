import React, { useEffect, useState } from 'react';
import { Download, FileText, Loader2, X } from 'lucide-react';
import { fetchProtectedDocumentUrl } from '../../utils/api';
import type { KycDocType } from '../../types/saas';

const DOC_LABELS: Record<KycDocType, string> = {
  gst: 'GST Registration Certificate',
  pan: 'PAN Card',
  aadhaar: 'Aadhaar Card',
  udyam: 'Udyam Registration Certificate',
};

interface DocumentPreviewModalProps {
  clientId: string;
  companyName: string;
  docType: KycDocType;
  originalName?: string;
  onClose: () => void;
}

export const DocumentPreviewModal: React.FC<DocumentPreviewModalProps> = ({
  clientId,
  companyName,
  docType,
  originalName,
  onClose,
}) => {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;
    setLoading(true);
    setError(null);
    setBlobUrl(null);

    fetchProtectedDocumentUrl(clientId, docType)
      .then((res) => {
        if (!active) {
          URL.revokeObjectURL(res.url);
          return;
        }
        createdUrl = res.url;
        setBlobUrl(res.url);
        setMimeType(res.mimeType);
      })
      .catch((err: Error) => {
        if (!active) return;
        setError(err.message || 'Could not load document.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [clientId, docType]);

  const isPdf = mimeType.includes('pdf');
  const isImage = mimeType.startsWith('image/');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={`${DOC_LABELS[docType]} preview`}
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-blue-50 text-blue-900">
              <FileText className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-sm font-semibold text-slate-900">
                {DOC_LABELS[docType]}
              </h3>
              <p className="truncate text-xs text-slate-500">
                {companyName}
                {originalName ? ` • ${originalName}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {blobUrl && (
              <a
                href={blobUrl}
                download={originalName || `${docType}-${clientId}`}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" />
                Download
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              aria-label="Close document preview"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex flex-1 items-center justify-center overflow-auto bg-slate-100 p-4 min-h-[380px]">
          {loading && (
            <div className="flex flex-col items-center gap-2 text-sm text-slate-600">
              <Loader2 className="h-6 w-6 animate-spin text-blue-900" />
              <span>Loading encrypted document...</span>
            </div>
          )}

          {!loading && error && (
            <div className="max-w-md rounded-md border border-red-200 bg-red-50 px-4 py-3 text-center text-sm text-red-700">
              {error}
            </div>
          )}

          {!loading && !error && blobUrl && isImage && (
            <img
              src={blobUrl}
              alt={`${DOC_LABELS[docType]} for ${companyName}`}
              className="max-h-[70vh] max-w-full rounded border border-slate-200 bg-white object-contain shadow-sm"
            />
          )}

          {!loading && !error && blobUrl && isPdf && (
            <iframe
              src={blobUrl}
              title={DOC_LABELS[docType]}
              className="h-[70vh] w-full rounded border border-slate-200 bg-white"
            />
          )}

          {!loading && !error && blobUrl && !isImage && !isPdf && (
            <div className="text-center text-sm text-slate-600">
              <p className="mb-3">Preview not available for this file type.</p>
              <a
                href={blobUrl}
                download={originalName || `${docType}-${clientId}`}
                className="inline-flex items-center gap-2 rounded-md bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                <Download className="h-4 w-4" />
                Download File
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
